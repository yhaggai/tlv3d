import { createServer } from "node:http";
import { existsSync, readFileSync, readdirSync, mkdirSync, statSync } from "node:fs";
import { join, resolve, sep } from "node:path";
import { parseArgs } from "node:util";
import * as esbuild from "esbuild";
import { openArea } from "./areas.ts";
import { ecefToEnu,llhToEcef } from "./camera.ts";
import { DERIVED,PIPELINE } from "./paths.ts";
import type { TileObjects } from "../page/renderer.ts";

const {values,positionals}=parseArgs({allowPositionals:true,options:{port:{type:"string",default:"4174"},lat:{type:"string"},lon:{type:"string"},radius:{type:"string",default:"350"}}});
const name=positionals[0]??"rothschild",area=openArea(name),root=join(DERIVED,name),ground=join(root,"ground"),scene=join(root,"scene");
for(const path of [join(ground,"meta.json"),join(ground,"height.bin"),join(ground,"features.json"),scene]){
 if(!existsSync(path)) throw new Error("Missing "+path+". Run npm run fetch -- "+name+", npm run ground -- "+name+", npm run scene -- "+name+" first.");
}
const lat=Number(values.lat??(area.bbox[0]+area.bbox[2])/2),lon=Number(values.lon??(area.bbox[1]+area.bbox[3])/2),radius=Number(values.radius);
if(!Number.isFinite(lat)||!Number.isFinite(lon)||!Number.isFinite(radius)||radius<50||radius>600||lat<area.bbox[0]||lat>area.bbox[2]||lon<area.bbox[1]||lon>area.bbox[3])throw Error("Choose a center inside the prepared area and radius 50–600m.");
const [x,y]=ecefToEnu(llhToEcef(lat,lon,0));
const bounds:[number,number,number,number]=[x-radius,y-radius,x+radius,y+radius];
const inBounds=(p:number[])=>p[0]>=bounds[0]&&p[0]<=bounds[2]&&p[1]>=bounds[1]&&p[1]<=bounds[3];
const ringIn=(ring:number[][])=>ring.length>0&&Math.min(...ring.map(p=>p[0]))<=bounds[2]&&Math.max(...ring.map(p=>p[0]))>=bounds[0]&&Math.min(...ring.map(p=>p[1]))<=bounds[3]&&Math.max(...ring.map(p=>p[1]))>=bounds[1];
const objects:TileObjects={b:[],t:[],m:[],s:[]};
const seen=new Set<string>();
for(const file of readdirSync(scene).filter(f=>/^-?\d+_-?\d+\.json$/.test(f))){
 const bin=JSON.parse(readFileSync(join(scene,file),"utf8")) as TileObjects;
 const add=<T>(kind:string,entries:T[],out:T[],keep:(v:T)=>boolean)=>{for(const e of entries){if(!keep(e))continue;const key=kind+JSON.stringify(e);if(!seen.has(key)){seen.add(key);out.push(e);}}};
 add("b",bin.b??[],objects.b,e=>ringIn(e[0]));add("m",bin.m??[],objects.m!,e=>ringIn(e[4]));add("t",bin.t??[],objects.t,inBounds);add("s",bin.s??[],objects.s!,inBounds);
}
if(!objects.b.length&&!objects.m?.length)throw Error("No buildings in selected patch. Check prepared data and coordinates.");
const payload=JSON.stringify({bounds,objects});
const dist=join(PIPELINE,"page","dist");
mkdirSync(dist,{recursive:true});
await esbuild.build({entryPoints:[join(PIPELINE,"page","renderer.ts")],bundle:true,format:"esm",target:"es2022",outfile:join(dist,"interactive.js")});
const port=Number(values.port);
if(!Number.isInteger(port)||port<1||port>65535)throw Error("Invalid port");
createServer((req,res)=>{
 const p=new URL(req.url??"/","http://localhost").pathname;
 if(p==="/"){res.writeHead(200,{"Content-Type":"text/html; charset=utf-8"});return res.end('<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><title>TLV 3D Lab</title></head><body><script>if(!location.search){location.replace("/?interactive=1&ss=1&region='+encodeURIComponent(area.region)+'")}</script><script type="module" src="/interactive.js"></script></body></html>');}
 if(p==="/interactive-data.json"){res.writeHead(200,{"Content-Type":"application/json"});return res.end(payload);}
 const base=p.startsWith("/ground/")?ground:p.startsWith("/textures/")?join(PIPELINE,"style","textures"):dist;
 const file=resolve(base,p.startsWith("/ground/")?p.slice(8):p.startsWith("/textures/")?p.slice(10):p.slice(1));
 if(!file.startsWith(resolve(base)+sep)||!existsSync(file)||!statSync(file).isFile()){res.writeHead(404);return res.end("Not found");}
 const body=readFileSync(file),type=file.endsWith(".js")?"text/javascript":file.endsWith(".json")?"application/json":file.endsWith(".bin")?"application/octet-stream":file.endsWith(".jpg")?"image/jpeg":file.endsWith(".png")?"image/png":"application/octet-stream";
 const range=/^bytes=(\d+)-(\d+)$/.exec(req.headers.range??"");
 if(range){const a=Number(range[1]),b=Math.min(body.length-1,Number(range[2]));if(a>b){res.writeHead(416);return res.end();}res.writeHead(206,{"Content-Type":type,"Content-Range":"bytes "+a+"-"+b+"/"+body.length});return res.end(body.subarray(a,b+1));}
 res.writeHead(200,{"Content-Type":type});res.end(body);
}).listen(port,"127.0.0.1",()=>console.log("City Lab: http://localhost:"+port+" · "+objects.b.length+" extrusions · "+(objects.m?.length??0)+" detailed meshes"));
