'use strict';
// Levice 3D – menovky miest v oblohe a dopravné značky pri hraniciach
// Keď hráč prichádza do blízkosti okraja mapy smerom k susednému sídlu, ukáže sa:
// - dopravná značka na ceste (obdĺžnik so šípkou a názvom)
// - nápis v oblohe nad horizontom (Sprite mimo hmly)

const LOCATIONS=[
  { name:'Mochovce', azimut:5*Math.PI/4, distance:8000 },   // JZ, ~8 km (jadrová elektrárňa)
  { name:'Nitra', azimut:-Math.PI/3, distance:30000 },      // ZJZ, ~30 km
  { name:'Nové Zámky', azimut:Math.PI/1.8, distance:40000 },// J, ~40 km
  { name:'Šurany', azimut:Math.PI/6, distance:15000 }       // JV, ~15 km
];

let locationSigns=[];   // značky na cestách (Mesh)
let locationSkyNames=[];// mená v oblohe (Sprite)
let activeLocations=[]; // aktuálne viditeľné lokality

function signTexture(text){
  return texCanvas(256,128,g=>{
    g.fillStyle='#fff';
    g.fillRect(0,0,256,128);
    g.strokeStyle='#000';
    g.lineWidth=4;
    g.strokeRect(2,2,252,124);
    // šípka smerom dopredu (vzdialenosť)
    g.fillStyle='#000';
    g.beginPath();
    g.moveTo(30,64); g.lineTo(70,48); g.lineTo(70,56); g.lineTo(120,56);
    g.lineTo(120,72); g.lineTo(70,72); g.lineTo(70,80);
    g.closePath(); g.fill();
    // názov miesta
    g.fillStyle='#000';
    g.font='bold 32px sans-serif';
    g.textAlign='left';
    g.fillText(text,140,78);
  });
}

function skyNameTexture(text){
  return texCanvas(512,128,g=>{
    // polopriehľadné pozadie pre čitateľnosť
    g.fillStyle='rgba(10,14,20,0.7)';
    g.fillRect(0,0,512,128);
    // biely nápis
    g.fillStyle='#fff';
    g.font='bold 64px sans-serif';
    g.textAlign='center';
    g.fillText(text,256,88);
  });
}

function buildLocationSigns(){
  if(!WORLD || !WORLD.roadSegs) return;
  for(const loc of LOCATIONS){
    // nájdi najbližší úsek cesty k okraju mapy v danom smere
    const edgeX=Math.sin(loc.azimut)*WORLD_HALF;
    const edgeZ=-Math.cos(loc.azimut)*WORLD_HALF;
    let bestSeg=null, bestDist=1e9;
    for(const seg of WORLD.roadSegs){
      const mx=(seg.ax+seg.bx)/2, mz=(seg.az+seg.bz)/2;
      const dist=Math.hypot(mx-edgeX, mz-edgeZ);
      if(dist<bestDist && dist<WORLD_HALF/2){
        bestDist=dist;
        bestSeg={ seg, x:mx, z:mz };
      }
    }
    if(!bestSeg) continue;

    // vytvor značku na ceste
    const tex=new THREE.CanvasTexture(signTexture(loc.name));
    const mat=new THREE.MeshBasicMaterial({ map:tex, fog:false });
    const geo=new THREE.PlaneGeometry(4,2);
    const sign=new THREE.Mesh(geo,mat);
    sign.position.set(bestSeg.x, groundH(bestSeg.x,bestSeg.z)+3, bestSeg.z);
    // otoč značku smerom k hráčovi (proti azimutu lokality)
    sign.rotation.y=loc.azimut+Math.PI;
    scene.add(sign);
    locationSigns.push({ mesh:sign, loc });

    // vytvor nápis v oblohe
    const skyTex=new THREE.CanvasTexture(skyNameTexture(loc.name));
    const skyMat=new THREE.SpriteMaterial({ map:skyTex, fog:false, transparent:true, opacity:0 });
    const skySprite=new THREE.Sprite(skyMat);
    skySprite.scale.set(200,50,1);
    scene.add(skySprite);
    locationSkyNames.push({ sprite:skySprite, loc, mat:skyMat });
  }
}

function updateLocationSigns(){
  if(!locationSigns.length) return;
  const carPos={ x:car.x, z:car.z };
  activeLocations=[];

  for(let i=0;i<LOCATIONS.length;i++){
    const loc=LOCATIONS[i];
    const signInfo=locationSigns[i];
    const skyInfo=locationSkyNames[i];

    // vypočítaj vzdialenosť hráča od okraja mapy v smere lokality
    const edgeX=Math.sin(loc.azimut)*WORLD_HALF;
    const edgeZ=-Math.cos(loc.azimut)*WORLD_HALF;
    const distToEdge=Math.hypot(carPos.x-edgeX, carPos.z-edgeZ);

    // značka sa ukáže keď hráč je blízko okraja (do 300 m) a smeruje k lokalite
    const playerDir=car.h;
    let angleDiff=Math.abs(playerDir-loc.azimut);
    if(angleDiff>Math.PI) angleDiff=2*Math.PI-angleDiff;

    const showSign=distToEdge<300 && angleDiff<Math.PI/4;
    signInfo.mesh.visible=showSign;

    // nápis v oblohe sa ukáže keď hráč je blízko okraja (do 400 m)
    const showSky=distToEdge<400 && angleDiff<Math.PI/3;
    if(showSky){
      skyInfo.mat.opacity=Math.max(0, 1-distToEdge/400);
      // umiestni nápis nad horizont v smere lokality
      const spriteDist=2000;
      skyInfo.sprite.position.set(
        carPos.x+Math.sin(loc.azimut)*spriteDist,
        carPos.y+150,
        carPos.z-Math.cos(loc.azimut)*spriteDist
      );
      activeLocations.push(loc);
    } else {
      skyInfo.mat.opacity=0;
    }
  }
}

// inicializácia po vytvorení sveta
function initLocations(){
  buildLocationSigns();
}