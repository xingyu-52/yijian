// One short-lived worker per operation. No image is sent over the network.
let session
async function segment(rgba){
 if(!session){
  importScripts('matte/ort.wasm.min.js')
  ort.env.wasm.numThreads=1
  ort.env.wasm.simd=false
  ort.env.wasm.wasmPaths=new URL('./matte/',location.href).href
  session=await ort.InferenceSession.create(new URL('matte/u2netp.onnx',location.href).href,{executionProviders:['wasm']})
 }
 const n=320*320, input=new Float32Array(n*3)
 const means=[.485,.456,.406],dev=[.229,.224,.225]
 for(let j=0;j<3;j++)for(let k=0;k<n;k++)input[j*n+k]=(rgba[4*k+j]/255-means[j])/dev[j]
 const res=await session.run({[session.inputNames[0]]:new ort.Tensor('float32',input,[1,3,320,320])})
 const out=res[session.outputNames[0]].data
 let lo=1,hi=0
 for(let x of out){lo=Math.min(lo,x);hi=Math.max(hi,x)}
 if(hi-lo<.06)throw Error('mask')
 return Uint8ClampedArray.from(out,x=>255*(x-lo)/(hi-lo))
}
async function pose(pixels){
 importScripts('pose/tf.min.js')
 await tf.setBackend('cpu')
 const net=await tf.loadGraphModel(new URL('pose/model.json',location.href).href)
 const input=tf.tensor4d(pixels,[1,192,192,3],'int32')
 return (await net.predict(input).array())[0][0]
}
onmessage=async({data})=>{
 try{
 if(data.type==='pose')postMessage({points:await pose(data.image)})
 else for(let i=0;i<data.images.length;i++)postMessage({i,alpha:await segment(data.images[i])})
 }catch(err){console.warn('Local inference failed:',err.message);postMessage({error:true})}
}
