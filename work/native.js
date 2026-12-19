// Matrix version 2 is stored as a SampledXY header followed by big-endian doubles.
function spectrogramImage(bytes,start,end,top,range){
 const d=new DataView(bytes.buffer,bytes.byteOffset,bytes.length),base=13+bytes[12]
 const nx=d.getInt32(base+16),dx=d.getFloat64(base+20),x1=d.getFloat64(base+28)
 const ny=d.getInt32(base+52),dy=d.getFloat64(base+56),y1=d.getFloat64(base+64)
 if(nx<=0||ny<=0||base+72+nx*ny*8!==bytes.length)throw Error('Unrecognized Spectrogram format.')
 const canvas=document.createElement('canvas'),w=canvas.width=1500,h=canvas.height=420,c=canvas.getContext('2d'),im=c.createImageData(w,h)
 const values=new Float32Array(nx*ny),peaks=new Float32Array(nx)
 let max=0
 for(let i=0;i<ny;i++){
  const pre=6*Math.log2((y1+i*dy)/1000+1e-308)
  for(let j=0;j<nx;j++){
   const k=i*nx+j,db=10*Math.log10(d.getFloat64(base+72+8*k)/4e-10+1e-308)+pre
   values[k]=db;peaks[j]=Math.max(peaks[j],db);max=Math.max(max,db)
  }
 }
 for(let i=0;i<h;i++){
  const y=Math.max(0,Math.min(ny-1,((h-1-i)/(h-1)*top-y1)/dy)),a=Math.floor(y),b=Math.min(ny-1,a+1),q=y-a
  for(let j=0;j<w;j++){
   let x=(start+j/(w-1)*(end-start)-x1)/dx,v=255
   if(x>=-.5&&x<=nx-.5){
    x=Math.max(0,Math.min(nx-1,x))
    const l=Math.floor(x),r=Math.min(nx-1,l+1),u=x-l
    const left=values[a*nx+l]*(1-q)+values[b*nx+l]*q+.2*(max-peaks[l])
    const right=values[a*nx+r]*(1-q)+values[b*nx+r]*q+.2*(max-peaks[r])
    v=255*(max-left*(1-u)-right*u)/range
   }
   const k=4*(i*w+j);im.data[k]=im.data[k+1]=im.data[k+2]=v;im.data[k+3]=255
  }
 }
 c.putImageData(im,0,0);return canvas.toDataURL()
}
