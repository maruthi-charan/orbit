const esbuild=require('esbuild')
for(const [name,contents] of Object.entries({
  office:"export {default as Excel} from 'exceljs';export {default as Slides} from 'pptxgenjs';export {Document,Paragraph,TextRun,Packer} from 'docx';export {unzipSync,strFromU8} from 'fflate';",
  scene:"export {Scene,PerspectiveCamera,WebGLRenderer,Mesh,MeshStandardMaterial,DirectionalLight,HemisphereLight,TorusKnotGeometry,BoxGeometry,SphereGeometry,TorusGeometry,IcosahedronGeometry,GridHelper} from 'three';export {OBJExporter} from 'three/examples/jsm/exporters/OBJExporter.js';",
  share:"export {Peer} from 'peerjs';export {default as QR} from 'qrcode';"
})){
 esbuild.buildSync({nodePaths:process.env.NODE_PATH?[process.env.NODE_PATH]:[],stdin:{contents,resolveDir:__dirname},platform:'browser',target:'es2022',format:'esm',bundle:true,minify:true,outfile:'dist/lib/'+name+'.mjs',legalComments:'linked'})
}
