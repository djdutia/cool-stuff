/* A small QR code generator: byte mode, error correction M, versions 1 to 6 (up to 106 bytes),
   which is plenty for a web address. No library and nothing sent anywhere.
   qrMatrix(text) returns rows of booleans; qrSvg(text) draws them with the required white border. */
{
// per version: data codewords, error-correction codewords per block, blocks
const SPEC=[null,[16,10,1],[28,16,1],[44,26,1],[64,18,2],[86,24,2],[108,16,4]];
const EXP=[],LOG=[];
for(let i=0,x=1;i<255;i++){EXP[i]=x;LOG[x]=i;x<<=1;if(x&256)x^=0x11d}
const mul=(a,b)=>a&&b?EXP[(LOG[a]+LOG[b])%255]:0;
function correction(data,n){
  let gen=[1];
  for(let i=0;i<n;i++){const next=gen.concat(0);for(let j=0;j<gen.length;j++)next[j+1]^=mul(gen[j],EXP[i]);gen=next}
  const rem=Array(n).fill(0);
  for(const byte of data){const f=byte^rem.shift();rem.push(0);for(let i=0;i<n;i++)rem[i]^=mul(gen[i+1],f)}
  return rem;
}
function codewords(bytes){
  const v=SPEC.findIndex(s=>s&&bytes.length<=s[0]-2);
  if(v<0)throw new Error('too long for a QR code here');
  const[size,ecc,blocks]=SPEC[v],bits=[];
  const put=(val,len)=>{for(let i=len-1;i>=0;i--)bits.push(val>>>i&1)};
  put(4,4);put(bytes.length,8);bytes.forEach(b=>put(b,8));
  put(0,Math.min(4,size*8-bits.length));while(bits.length%8)bits.push(0);
  const data=[];for(let i=0;i<bits.length;i+=8)data.push(parseInt(bits.slice(i,i+8).join(''),2));
  for(let pad=0xec;data.length<size;pad^=0xec^0x11)data.push(pad);
  const per=size/blocks,d=[],e=[],out=[];
  for(let b=0;b<blocks;b++){d.push(data.slice(b*per,(b+1)*per));e.push(correction(d[b],ecc))}
  for(let i=0;i<per;i++)d.forEach(x=>out.push(x[i]));
  for(let i=0;i<ecc;i++)e.forEach(x=>out.push(x[i]));
  return{v,out};
}
const MASKS=[(x,y)=>(x+y)%2,(x,y)=>y%2,x=>x%3,(x,y)=>(x+y)%3,(x,y)=>(Math.floor(x/3)+Math.floor(y/2))%2,
  (x,y)=>x*y%2+x*y%3,(x,y)=>(x*y%2+x*y%3)%2,(x,y)=>((x+y)%2+x*y%3)%2];
function penalty(m){
  const n=m.length;let score=0,dark=0;
  const lines=m.map(r=>r.map(Number).join('')).concat(m.map((_,x)=>m.map(r=>Number(r[x])).join('')));
  for(const l of lines){
    for(const run of l.match(/0{5,}|1{5,}/g)||[])score+=run.length-2;
    score+=40*((l.match(/(?=10111010000|00001011101)/g)||[]).length);
  }
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    if(m[y][x])dark++;
    if(y<n-1&&x<n-1&&m[y][x]===m[y][x+1]&&m[y][x]===m[y+1][x]&&m[y][x]===m[y+1][x+1])score+=3;
  }
  return score+10*Math.floor(Math.abs(dark*100/(n*n)-50)/5);
}
globalThis.qrMatrix=text=>{
  const{v,out}=codewords(Array.from(new TextEncoder().encode(text))),n=17+4*v;
  const m=Array.from({length:n},()=>Array(n).fill(false)),fixed=Array.from({length:n},()=>Array(n).fill(false));
  const set=(x,y,dark)=>{if(x>=0&&y>=0&&x<n&&y<n){m[y][x]=!!dark;fixed[y][x]=true}};
  for(let i=0;i<n;i++){set(6,i,i%2===0);set(i,6,i%2===0)}
  const square=(cx,cy,r,light)=>{for(let dy=-r;dy<=r;dy++)for(let dx=-r;dx<=r;dx++)set(cx+dx,cy+dy,!light.includes(Math.max(Math.abs(dx),Math.abs(dy))))};
  [[3,3],[n-4,3],[3,n-4]].forEach(([x,y])=>square(x,y,4,[2,4]));
  if(v>1)square(n-7,n-7,2,[1]);
  const format=mask=>{ // error correction M is 00 in the top two bits
    let rem=mask;for(let i=0;i<10;i++)rem=(rem<<1)^((rem>>>9)*0x537);
    const bits=((mask<<10)|rem)^0x5412,bit=i=>bits>>>i&1;
    for(let i=0;i<=5;i++)set(8,i,bit(i));
    set(8,7,bit(6));set(8,8,bit(7));set(7,8,bit(8));
    for(let i=9;i<15;i++)set(14-i,8,bit(i));
    for(let i=0;i<8;i++)set(n-1-i,8,bit(i));
    for(let i=8;i<15;i++)set(8,n-15+i,bit(i));
    set(8,n-8,true);
  };
  format(0); // reserves the space
  let i=0;
  for(let right=n-1;right>=1;right-=2){
    if(right===6)right=5;
    for(let step=0;step<n;step++)for(let j=0;j<2;j++){
      const x=right-j,y=((right+1)&2)===0?n-1-step:step;
      if(!fixed[y][x]&&i<out.length*8){m[y][x]=!!(out[i>>>3]>>>(7-(i&7))&1);i++}
    }
  }
  const flip=mask=>{for(let y=0;y<n;y++)for(let x=0;x<n;x++)if(!fixed[y][x]&&MASKS[mask](x,y)===0)m[y][x]=!m[y][x]};
  let best=0,low=Infinity;
  for(let mask=0;mask<8;mask++){flip(mask);format(mask);const s=penalty(m);if(s<low){low=s;best=mask}flip(mask)}
  flip(best);format(best);
  return m;
};
globalThis.qrSvg=(text,label)=>{
  const m=qrMatrix(text),n=m.length+8;
  let d='';m.forEach((row,y)=>row.forEach((dark,x)=>{if(dark)d+=`M${x+4} ${y+4}h1v1h-1z`}));
  return `<svg viewBox="0 0 ${n} ${n}" shape-rendering="crispEdges" role="img" aria-label="${label||'QR code'}"><rect width="${n}" height="${n}" fill="#fff"/><path d="${d}" fill="#000"/></svg>`;
};
}
