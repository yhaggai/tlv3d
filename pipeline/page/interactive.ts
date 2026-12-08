import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import type { TileObjects } from "./renderer.ts";

type Bounds = [number, number, number, number];
type Context = {
  renderer: THREE.WebGLRenderer; scene: THREE.Scene; objects: THREE.Group;
  groundMesh: THREE.Mesh; buildingMaterial: THREE.ShaderMaterial;
  ground: (x:number,y:number)=>number; buildObjects:(data:TileObjects)=>void;
  buildGround:(bounds:Bounds,data:TileObjects)=>void;
};

export async function startInteractive(c:Context) {
  const response = await fetch("/interactive-data.json");
  if (!response.ok) throw new Error("Missing local scene data. Run the fetch, ground and scene pipeline first.");
  const {bounds,objects:data} = await response.json() as {bounds:Bounds;objects:TileObjects};
  c.buildObjects(data);
  c.buildGround(bounds,data);
  const {renderer,scene} = c;
  const center = new THREE.Vector3((bounds[0]+bounds[2])/2,(bounds[1]+bounds[3])/2,0);
  center.z = c.ground(center.x,center.y);
  const span = Math.max(bounds[2]-bounds[0],bounds[3]-bounds[1]);
  const perspective = new THREE.PerspectiveCamera(50,1,0.5,span*8);
  const ortho = new THREE.OrthographicCamera(-span/2,span/2,span/2,-span/2,0.5,span*8);
  for (const camera of [perspective,ortho]) camera.up.set(0,0,1);
  let camera:THREE.PerspectiveCamera|THREE.OrthographicCamera=perspective;
  let controls = new OrbitControls(camera,renderer.domElement);
  const configure=()=>{controls.enableDamping=true; controls.target.copy(center);controls.maxDistance=span*2;controls.maxPolarAngle=Math.PI/2-.005;controls.update();};
  renderer.setClearColor(0xb6cee2,1);
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));
  document.body.style.cssText="margin:0;overflow:hidden;font:14px system-ui;background:#b6cee2";
  renderer.domElement.style.cssText="display:block;touch-action:none";
  scene.add(new THREE.HemisphereLight(0xe8f1ff,0xb4a38c,1.8));
  const sun=new THREE.DirectionalLight(0xfff1dc,2.4);
  sun.position.copy(center).add(new THREE.Vector3(-300,-250,450));sun.target.position.copy(center);scene.add(sun,sun.target);
  sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);sun.shadow.camera.left=-span/2;sun.shadow.camera.right=span/2;sun.shadow.camera.top=span/2;sun.shadow.camera.bottom=-span/2;sun.shadow.camera.far=span*3;sun.shadow.bias=-0.0002;sun.shadow.normalBias=.2;
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
  renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1;
  const materials=new Map<THREE.Mesh,THREE.Material|THREE.Material[]>();
  // Preserve the upstream façade shader, including its window grid. A separate physical
  // material mode experiments with lit, rough concrete; it is not a photographic texture.
  const physical=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.78,metalness:.04,side:THREE.DoubleSide});
  c.objects.traverse(o=>{if(o instanceof THREE.Mesh){o.castShadow=true;o.receiveShadow=true;if(o.material===c.buildingMaterial)materials.set(o,o.material);}});
  const oldGround=c.groundMesh.material;
  const groundMap=(oldGround instanceof THREE.MeshBasicMaterial)?oldGround.map:null;
  const groundPhysical=new THREE.MeshStandardMaterial({map:groundMap,color:groundMap?0xffffff:0xaca99d,roughness:1,side:THREE.DoubleSide});
  c.groundMesh.geometry.computeVertexNormals();c.groundMesh.receiveShadow=true;
  const panel=document.createElement("div");panel.style.cssText="position:absolute;top:12px;left:12px;max-width:calc(100vw - 48px);padding:12px;background:#111e; color:white;border-radius:10px;display:grid;gap:8px;z-index:1";
  panel.innerHTML='<strong>TLV 3D · Camera Lab</strong><div id="presets"></div><label>Projection <select id="projection"><option value="perspective">Perspective</option><option value="ortho">Orthographic</option></select></label><label>Materials <select id="materials"><option value="facade">Original window façades</option><option value="physical">Physical concrete study</option></select></label><label>Field of view <input id="fov" type="range" min="25" max="90" value="50"></label><label>Sun angle <input id="sun" type="range" min="0" max="360" value="220"></label><small>Drag to orbit · pinch or scroll to zoom</small><small>Procedural materials, not surveyed façade photographs.</small>';
  document.body.append(panel);
  const credit=document.createElement("div");credit.style.cssText="position:absolute;bottom:0;left:0;background:#111d;color:white;padding:6px;font:11px system-ui";credit.textContent="Map data © OpenStreetMap contributors · Tel Aviv-Yafo Municipality · Terrain: Copernicus DEM © DLR, Airbus DS · Renderer adapted from Isometric City (MIT)";document.body.append(credit);
  function resize(){const w=innerWidth,h=innerHeight;renderer.setSize(w,h);perspective.aspect=w/h;perspective.updateProjectionMatrix();ortho.left=-span/2*w/h;ortho.right=span/2*w/h;ortho.updateProjectionMatrix();}
  function preset(pitch:number,distance:number,heading=220){
    const a=THREE.MathUtils.degToRad(pitch),b=THREE.MathUtils.degToRad(heading);
    camera.position.copy(center).add(new THREE.Vector3(Math.sin(b)*Math.cos(a)*distance,Math.cos(b)*Math.cos(a)*distance,Math.sin(a)*distance));
    controls.target.copy(center);controls.update();
  }
  configure();resize();preset(45,span*.9);
  for(const [name,pitch,distance] of [["Top",89,span],["Isometric",45,span*.9],["Drone",18,span*.65],["Low angle",5,span*.45]] as const){
    const b=document.createElement("button");b.textContent=name;b.onclick=()=>preset(pitch,distance);panel.querySelector("#presets")!.append(b);
  }
  panel.querySelector<HTMLSelectElement>("#projection")!.onchange=e=>{
    const next=(e.target as HTMLSelectElement).value==="ortho"?ortho:perspective;
    const target=controls.target.clone();next.position.copy(camera.position);controls.dispose();camera=next;controls=new OrbitControls(camera,renderer.domElement);configure();controls.target.copy(target);controls.update();
  };
  panel.querySelector<HTMLSelectElement>("#materials")!.onchange=e=>{
    const enabled=(e.target as HTMLSelectElement).value==="physical";
    materials.forEach((original,mesh)=>{mesh.material=enabled?physical:original;});
    c.groundMesh.material=enabled?groundPhysical:oldGround;
  };
  panel.querySelector<HTMLInputElement>("#fov")!.oninput=e=>{perspective.fov=Number((e.target as HTMLInputElement).value);perspective.updateProjectionMatrix();};
  panel.querySelector<HTMLInputElement>("#sun")!.oninput=e=>{const angle=THREE.MathUtils.degToRad(Number((e.target as HTMLInputElement).value));sun.position.copy(center).add(new THREE.Vector3(Math.sin(angle)*400,Math.cos(angle)*400,450));};
  addEventListener("resize",resize);
  renderer.setAnimationLoop(()=>{controls.update();renderer.render(scene,camera);});
}
