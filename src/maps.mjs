export const distance = (a,b) => Math.hypot(a[0]-b[0],a[2]-b[2]);
export const radial = (radius,degrees,y=0,cx=0) => {
  const a=degrees*Math.PI/180;
  return [cx+radius*Math.cos(a),y,radius*Math.sin(a)];
};
const circle = (count,radius,start=0,y=0,cx=0) => Array.from({length:count},(_,i)=>radial(radius,start+i*360/count,y,cx));
export function createMap(night) {
  const maps = {
    1: {name:'Đảo Bến',duration:300,interval:480,cap:6,
      islands:[[0,0,40]],pads:[],charms:[],
      lights:[[0,0,25],[23.8,0,7.7],[14.7,0,-20.2],[-14.7,0,-20.2],[-23.8,0,7.7]],
      points:[...circle(8,12),...circle(16,33)],mist:circle(12,37,15)},
    2: {name:'Đảo Cau',duration:330,interval:420,cap:8,
      islands:[[0,0,28],[70,0,28]],pads:[{pos:[20,0,18],target:[70,0,0],up:14,speed:24},{pos:[50,0,-18],target:[0,0,0],up:14,speed:24}],
      charms:[[35,0,0]],
      lights:[[0,0,20],[17,0,-10],[-17,0,-10],[70,0,20],[87,0,-10],[53,0,-10]],
      points:[...circle(4,10),...circle(8,22),...circle(4,10,0,0,70),...circle(8,22,0,0,70)],
      mist:[...circle(8,26,22.5),...circle(8,26,22.5,0,70)]},
    3: {name:'Đảo Chuông',duration:360,interval:360,cap:10,
      islands:[[0,0,45]],pads:[{pos:[0,3,13],target:[0,3,0],up:12,speed:8}],
      charms:[[30,0,25],[-30,0,25]],
      lights:[[0,6,6],[18,3,10],[-18,3,10],[35,0,-10],[-35,0,-10],[20,0,-35],[-20,0,-35]],
      points:[...circle(18,34),...Array.from({length:8},(_,i)=>radial(18,20+i*20,3)),...circle(4,5,45,6)],
      mist:circle(16,43)},
  };
  return maps[night];
}
export function terrain(night,x,z) {
  if (night===2) return Math.hypot(x,z)<=28 || Math.hypot(x-70,z)<=28 || (x>=26 && x<=44 && Math.abs(z)<=2) ? 0 : -Infinity;
  const r=Math.hypot(x,z);
  if (r>(night===1?40:45)) return -Infinity;
  if (night===1) return 0;
  if (r<=2) return 14;
  if (r<=8) return 6;
  if (z>0 && r>=12 && r<=24) return 3;
  for (const deg of [30,150]) {
    const a=deg*Math.PI/180;
    const along=x*Math.cos(a)+z*Math.sin(a);
    const across=-x*Math.sin(a)+z*Math.cos(a);
    if (Math.abs(across)<=1.5 && along>=24 && along<=30) return (30-along)/2;
  }
  return 0;
}

