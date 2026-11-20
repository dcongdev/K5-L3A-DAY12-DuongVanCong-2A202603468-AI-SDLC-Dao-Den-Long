import {distance,terrain} from './maps.mjs';
const palette={
  sky:'#0E1430',fog:'#1B2350',grass:'#2F5D50',sand:'#C9B48A',wood:'#6B4A2F',cloud:'#12384A',
  light:'#FFB347',core:'#FFE9B0',off:'#5B5F6E',mote:'#FFF6C2',halo:'#FFE58A',
  shade:'#120A1A',rim:'#7A3CFF',stunned:'#3A3450',shirt:'#E8E2D0',red:'#C8102E',gold:'#F2C14E',drifter:'#8FA3B8',
};
const rgb=(hex)=>[1,3,5].map((i)=>parseInt(hex.slice(i,i+2),16)/255);
function normalize(v) { const length=Math.hypot(...v); return v.map((x)=>x/(length||1)); }
function cross(a,b) { return [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]; }
function matrixMultiply(a,b) {
  const out=new Float32Array(16);
  for (let col=0;col<4;col++) for (let row=0;row<4;row++) {
    for (let k=0;k<4;k++) out[col*4+row]+=a[k*4+row]*b[col*4+k];
  }
  return out;
}
const meshCache=new Map();
class Geometry {
  constructor() { this.data=[]; }
  cached(key,pos,build) {
    let vertices=meshCache.get(key);
    if (!vertices) {
      const shape=new Geometry();
      build(shape);
      vertices=new Float32Array(shape.data);
      meshCache.set(key,vertices);
    }
    for (let i=0;i<vertices.length;i+=10) this.data.push(
      vertices[i]+pos[0],vertices[i+1]+pos[1],vertices[i+2]+pos[2],
      vertices[i+3],vertices[i+4],vertices[i+5],vertices[i+6],vertices[i+7],vertices[i+8],vertices[i+9]);
  }
  triangle(a,b,c,color,emission=0) {
    const normal=normalize(cross(b.map((v,i)=>v-a[i]),c.map((v,i)=>v-a[i])));
    const tint=rgb(color);
    for (const pos of [a,b,c]) this.data.push(...pos,...normal,...tint,emission);
  }
  quad(a,b,c,d,color,emission=0) { this.triangle(a,b,c,color,emission); this.triangle(a,c,d,color,emission); }
  box(pos,size,color,yaw=0,emission=0) {
    const points=[];
    for (const y of [0,size[1]]) for (const z of [-size[2]/2,size[2]/2]) for (const x of [-size[0]/2,size[0]/2]) {
      points.push([pos[0]+x*Math.cos(yaw)+z*Math.sin(yaw),pos[1]+y,pos[2]+z*Math.cos(yaw)-x*Math.sin(yaw)]);
    }
    for (const [a,b,c,d] of [[0,1,3,2],[4,6,7,5],[0,4,5,1],[2,3,7,6],[0,2,6,4],[1,5,7,3]]) this.quad(points[a],points[b],points[c],points[d],color,emission);
  }
  cylinder(pos,radius,height,color,segments=16,topRadius=radius,emission=0,raw=false) {
    if (!raw) {
      this.cached(['cylinder',radius,height,color,segments,topRadius,emission].join(','),pos,
        (shape)=>shape.cylinder([0,0,0],radius,height,color,segments,topRadius,emission,true));
      return;
    }
    const bottom=[...pos],top=[pos[0],pos[1]+height,pos[2]];
    for (let i=0;i<segments;i++) {
      const a=i*Math.PI*2/segments,b=(i+1)*Math.PI*2/segments;
      const p=[pos[0]+Math.cos(a)*radius,pos[1],pos[2]+Math.sin(a)*radius];
      const q=[pos[0]+Math.cos(b)*radius,pos[1],pos[2]+Math.sin(b)*radius];
      const r=[pos[0]+Math.cos(b)*topRadius,top[1],pos[2]+Math.sin(b)*topRadius];
      const s=[pos[0]+Math.cos(a)*topRadius,top[1],pos[2]+Math.sin(a)*topRadius];
      this.quad(p,s,r,q,color,emission);
      this.triangle(top,r,s,color,emission); this.triangle(bottom,p,q,color,emission);
    }
  }
  sphere(pos,scale,color,emission=0,raw=false) {
    if (!raw) {
      this.cached('sphere'+scale.join(',')+color+emission,pos,(shape)=>shape.sphere([0,0,0],scale,color,emission,true));
      return;
    }
    const at=(a,b)=>[pos[0]+Math.cos(a)*Math.sin(b)*scale[0],pos[1]+Math.cos(b)*scale[1],pos[2]+Math.sin(a)*Math.sin(b)*scale[2]];
    for (let y=0;y<6;y++) for (let x=0;x<10;x++) {
      const a=x*Math.PI/5,b=(x+1)*Math.PI/5,c=y*Math.PI/6,d=(y+1)*Math.PI/6;
      this.quad(at(a,c),at(a,d),at(b,d),at(b,c),color,emission);
    }
  }
  terrace(inner,outer,start,end,y,color) {
    for (let i=0;i<48;i++) {
      const a=start+(end-start)*i/48,b=start+(end-start)*(i+1)/48;
      const p=[inner*Math.cos(a),y,inner*Math.sin(a)],q=[outer*Math.cos(a),y,outer*Math.sin(a)];
      const r=[outer*Math.cos(b),y,outer*Math.sin(b)],s=[inner*Math.cos(b),y,inner*Math.sin(b)];
      this.quad(s,r,q,p,color);
      this.quad(q,r,[r[0],0,r[2]],[q[0],0,q[2]],palette.sand);
      this.quad(p,[p[0],0,p[2]],[s[0],0,s[2]],s,palette.sand);
    }
  }
}
export class Renderer3D {
  constructor(canvas) {
    this.canvas=canvas;
    const gl=canvas.getContext('webgl',{antialias:true,alpha:false});
    if (!gl) throw new Error('Trình duyệt cần bật tăng tốc đồ họa WebGL.');
    this.gl=gl;
    const vertex=`
      attribute vec3 position; attribute vec3 normal; attribute vec3 color; attribute float emission;
      uniform mat4 vp; uniform vec3 eye; uniform float ambient;
      varying vec3 tint; varying float depth;
      void main(){
        gl_Position=vp*vec4(position,1.0);
        float sun=abs(dot(normal,normalize(vec3(.3,.8,.4))))*.52;
        tint=color*mix(min(1.0,ambient+sun),1.0,emission);
        depth=distance(position,eye);
      }`;
    const fragment=`
      precision mediump float; varying vec3 tint; varying float depth;
      void main(){ float fog=smoothstep(45.0,125.0,depth)*.83;
        gl_FragColor=vec4(mix(tint,vec3(.106,.137,.314),fog),1.0); }`;
    const compile=(kind,code)=>{
      const shader=gl.createShader(kind);gl.shaderSource(shader,code);gl.compileShader(shader);
      if (!gl.getShaderParameter(shader,gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader));
      return shader;
    };
    this.program=gl.createProgram();
    gl.attachShader(this.program,compile(gl.VERTEX_SHADER,vertex));
    gl.attachShader(this.program,compile(gl.FRAGMENT_SHADER,fragment));
    gl.linkProgram(this.program);
    if (!gl.getProgramParameter(this.program,gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(this.program));
    gl.useProgram(this.program);
    this.locations=Object.fromEntries(['position','normal','color','emission'].map((name)=>[name,gl.getAttribLocation(this.program,name)]));
    this.uniforms=Object.fromEntries(['vp','eye','ambient'].map((name)=>[name,gl.getUniformLocation(this.program,name)]));
    this.staticBuffer=gl.createBuffer(); this.dynamicBuffer=gl.createBuffer();
    gl.enable(gl.DEPTH_TEST);
    gl.clearColor(...rgb(palette.sky),1);
  }
  setMap(game) {
    this.night=game.night;
    const geo=new Geometry();
    geo.box([35,-5,0],[350,.3,300],palette.cloud);
    for (const [x,z,radius] of game.map.islands) {
      geo.cylinder([x,-4,z],radius*.93,3.6,palette.wood,64,radius);
      geo.cylinder([x,-.4,z],radius,.4,palette.sand,64);
      geo.cylinder([x,0,z],radius-.5,.025,palette.grass,64);
    }
    if (game.night===2) {
      for (let x=26;x<=44;x+=.55) geo.box([x,0,0],[.48,.12,4],palette.wood);
    }
    if (game.night===3) {
      geo.terrace(12,24,0,Math.PI,3,palette.grass);
      geo.cylinder([0,0,0],8,6,palette.sand,48);
      geo.cylinder([0,6,0],8,.025,palette.grass,48);
      geo.cylinder([0,6,0],2,8,palette.wood,16);
      geo.cylinder([0,14,0],3,2,palette.red,16,0);
      geo.sphere([0,13.5,0],[2.1,.2,2.1],palette.gold);
      for (const degrees of [30,150]) {
        const angle=degrees*Math.PI/180;
        const point=(r,side,y)=>[Math.cos(angle)*r-Math.sin(angle)*side,y,Math.sin(angle)*r+Math.cos(angle)*side];
        geo.quad(point(30,-1.5,0),point(24,-1.5,3),point(24,1.5,3),point(30,1.5,0),palette.sand);
      }
    }
    for (const pad of game.map.pads) {
      geo.cylinder(pad.pos,1,.12,palette.gold,20);
      geo.cylinder([pad.pos[0],pad.pos[1]+.12,pad.pos[2]],.72,.05,palette.red,20);
    }
    // Chi tiết ở mép đảo giữ trống các điểm tương tác.
    for (const [x,z,r] of game.map.islands) for (let i=0;i<15;i++) {
      const a=i*2.399;
      const pos=[x+Math.cos(a)*(r-2.5),0,z+Math.sin(a)*(r-2.5)];
      if (game.map.mist.some((p)=>distance(p,pos)<2)) continue;
      geo.cylinder(pos,.13,2.8,palette.wood,6);
      geo.cylinder([pos[0],1.9,pos[2]],1.1,1.2,palette.grass,6,0);
    }
    this.staticCount=geo.data.length/10;
    this.gl.bindBuffer(this.gl.ARRAY_BUFFER,this.staticBuffer);
    this.gl.bufferData(this.gl.ARRAY_BUFFER,new Float32Array(geo.data),this.gl.STATIC_DRAW);
  }
  camera(game,yaw,pitch) {
    const p=game.player.pos;
    const a=yaw*Math.PI/180;
    const target=[p[0],Math.max(-3,p[1])+1,p[2]];
    const eye=[target[0]-Math.sin(a)*12,target[1]+pitch,target[2]-Math.cos(a)*12];
    const z=normalize(eye.map((n,i)=>n-target[i]));
    const x=normalize(cross(z,[0,1,0]));
    const y=cross(x,z);
    const dot=(a,b)=>a.reduce((sum,n,i)=>sum+n*b[i],0);
    const view=new Float32Array([x[0],y[0],z[0],0,x[1],y[1],z[1],0,x[2],y[2],z[2],0,-dot(x,eye),-dot(y,eye),-dot(z,eye),1]);
    const aspect=this.canvas.width/this.canvas.height;
    const f=1/Math.tan(Math.PI/6);
    const near=.1,far=240;
    const projection=new Float32Array([f/aspect,0,0,0,0,f,0,0,0,0,(far+near)/(near-far),-1,0,0,2*far*near/(near-far),0]);
    this.vp=matrixMultiply(projection,view);
    this.eye=eye;
  }
  screen(pos) {
    const v=[...pos,1],r=[0,0,0,0];
    for (let row=0;row<4;row++) for (let k=0;k<4;k++) r[row]+=this.vp[k*4+row]*v[k];
    return {x:r[0]/r[3],y:r[1]/r[3],behind:r[3]<0};
  }
  drawBuffer(buffer,count) {
    const gl=this.gl;
    gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
    for (const [name,size,offset] of [['position',3,0],['normal',3,12],['color',3,24],['emission',1,36]]) {
      const loc=this.locations[name];
      gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,size,gl.FLOAT,false,40,offset);
    }
    gl.drawArrays(gl.TRIANGLES,0,count);
  }
  render(game,yaw,pitch,time,easyPalette) {
    if (this.night!==game.night) this.setMap(game);
    const gl=this.gl,canvas=this.canvas;
    const width=Math.round(canvas.clientWidth*Math.min(devicePixelRatio,1.5));
    const height=Math.round(canvas.clientHeight*Math.min(devicePixelRatio,1.5));
    if (canvas.width!==width||canvas.height!==height) { canvas.width=width;canvas.height=height; }
    gl.viewport(0,0,width,height);
    gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    this.camera(game,yaw,pitch);
    gl.uniformMatrix4fv(this.uniforms.vp,false,this.vp);
    gl.uniform3fv(this.uniforms.eye,this.eye);
    gl.uniform1f(this.uniforms.ambient,.15+.55*game.lanterns.filter((l)=>l.lit).length/game.lanterns.length);
    this.drawBuffer(this.staticBuffer,this.staticCount);
    const geo=new Geometry();
    for (const l of game.lanterns) {
      const [x,y,z]=l.pos;
      geo.cylinder([x,y,z],.45,.25,palette.wood);
      geo.cylinder([x,y,z],.1,2.5,palette.wood,8);
      const shadeScale=l.lit?1:.8;
      const low=l.lit&&!game.isSafe(l);
      const glow=low&&game.sim_tick%60>=30?.25:1;
      geo.sphere([x,y+2.3,z],[.55*shadeScale,.7*shadeScale,.55*shadeScale],l.lit?palette.light:palette.off,l.lit?glow:0);
      geo.cylinder([x,y+2.9,z],.58,.2,palette.wood,8,.4);
      geo.cylinder([x,y+1.5,z],.07,.25,palette.gold,6);
      if (l.lit) {
        geo.sphere([x,y+2.3,z],[.32,.61,.58],palette.core,glow);
        if (game.isSafe(l)) geo.cylinder([x,y+.04,z],6,.01,'#516B48',40);
      }
      const [dx,dz]=directionForView(l.pos,this.eye);
      const face=Math.atan2(dx,dz);
      if (l.lit) {
        const width=1.15*l.fuelUnits/game.fuelMax;
        geo.box([x,y+3.35,z],[1.25,.17,.11],palette.off,face);
        geo.box([x+dx*.08,y+3.35,z+dz*.08],[width,.11,.08],palette.gold,face,glow);
      } else {
        // Vết rách gấp khúc hướng về camera để dễ nhận ra từ mọi phía.
        const crack=[[0,.18],[-.065,.08],[.01,.015],[-.045,-.075],[.025,-.16]];
        for (let i=1;i<crack.length;i++) {
          const [a,b]=crack[i-1], [c,d]=crack[i];
          geo.triangle(
            [x+dx*.445+dz*a,y+2.3+b,z+dz*.445-dx*a],
            [x+dx*.445+dz*c,y+2.3+d,z+dz*.445-dx*c],
            [x+dx*.445+dz*(c+.04),y+2.3+d,z+dz*.445-dx*(c+.04)],palette.shade,
          );
        }
      }
    }
    for (const m of game.motes) {
      const [x,y,z]=m.pos;
      const bob=Math.sin(time*3+Number(m.id.replace(/\D/g,'')))*.12;
      geo.sphere([x,y+.45+bob,z],[.13,.17,.13],palette.mote,1);
      geo.box([x-.2,y+.45+bob,z],[.12,.025,.1],palette.halo,0,1);
      geo.box([x+.2,y+.45+bob,z],[.12,.025,.1],palette.halo,0,1);
    }
    for (const c of game.charms.filter((c)=>c.available)) {
      const [x,y,z]=c.pos;
      geo.box([x,y+.55,z],[.55,.8,.08],palette.gold,time);
      geo.box([x,y+.62,z],[.43,.65,.1],palette.red,time);
    }
    const rim=easyPalette?'#00B3FF':palette.rim;
    for (const s of game.shades) {
      const [x,y,z]=s.pos;
      geo.sphere([x,y,z],[.65,.8,.65],rim);
      geo.sphere([x,y+.03,z],[.6,.82,.6],s.state==='stunned'?palette.stunned:palette.shade);
      const dir=directionForView(s.pos,game.player.pos);
      for (const sign of [-1,1]) geo.sphere([x+dir[0]*.56+dir[1]*sign*.19,y+.2,z+dir[1]*.56-dir[0]*sign*.19],[.06,.1,.06],rim,1);
    }
    for (const d of game.drifters) {
      const [x,y,z]=d.pos;
      for (let i=0;i<7;i++) geo.sphere([x+Math.sin(time*6+i)*.15,y+.25+Math.cos(time*5+i)*.1,z-i*.23],[.18,.08,.22],palette.drifter,.5);
    }
    const p=game.player;
    const [x,y,z]=p.pos;
    const facing=Math.atan2(game.facing[0],game.facing[1]);
    const stride=Math.hypot(p.vel[0],p.vel[2])>.2?Math.sin(time*15)*.16:0;
    geo.cylinder([x,this.groundShadow(game)+.04,z],.4,.01,'#152C2B',12);
    if (!p.invuln_ticks||game.sim_tick%10<7) {
      geo.box([x-.18,y,z+stride],[.18,.5,.25],palette.wood,facing);
      geo.box([x+.18,y,z-stride],[.18,.5,.25],palette.wood,facing);
      geo.cylinder([x,y+.35,z],.32,.7,palette.shirt,10,.23);
      geo.sphere([x,y+1.24,z],[.23,.25,.23],'#D8A77E');
      geo.cylinder([x,y+1.4,z],.6,.37,palette.sand,16,0);
      geo.box([x,y+.96,z],[.5,.15,.5],palette.red,facing);
      geo.cylinder([x+.48,y+.8,z],.12,.25,palette.light,8,.12,1);
      geo.box([x+.48,y+1.05,z],[.025,.35,.025],palette.wood);
      if (p.pulse_cd_ticks>160) geo.terrace((180-p.pulse_cd_ticks)/4,(180-p.pulse_cd_ticks)/4+.12,0,Math.PI*2,y+.2,palette.halo);
    }
    if (game.wind.active||game.windWarning) {
      for (let i=0;i<24;i++) {
        const a=game.wind.dir_deg*Math.PI/180;
        const d=(time*8+i*2)%22-11;
        geo.box([x+Math.cos(a)*d+Math.sin(i)*6,y+1+i%4,z+Math.sin(a)*d+Math.cos(i)*6],[.3,.025,.13],palette.gold,a);
      }
    }
    gl.bindBuffer(gl.ARRAY_BUFFER,this.dynamicBuffer);
    gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(geo.data),gl.DYNAMIC_DRAW);
    this.drawBuffer(this.dynamicBuffer,geo.data.length/10);
  }
  groundShadow(game) {
    const floor=terrain(game.night,game.player.pos[0],game.player.pos[2]);
    return Number.isFinite(floor)?floor:-5;
  }
}
function directionForView(a,b) {
  const d=Math.hypot(b[0]-a[0],b[2]-a[2])||1;
  return [(b[0]-a[0])/d,(b[2]-a[2])/d];
}

