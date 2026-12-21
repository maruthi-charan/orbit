const OrbitDocs=(()=>{
function rows(s){
 return s.trim().split(/\r?\n/).filter(l=>!/^\s*\|?[\s:|-]+$/.test(l)).map(line=>{
 let sep=line.includes('\t')?'\t':line.includes('|')?'|':','
 if(sep==='|')line=line.trim().replace(/^\||\|$/g,'')
 let fields=[],v='',quote=false
 for(let i=0;i<line.length;i++){let c=line[i];if(c==='"'){if(quote&&line[i+1]==='"'){v+='"';i++}else quote=!quote}else if(!quote&&c===sep){fields.push(v.trim());v=''}else v+=c}
 fields.push(v.trim());return fields.slice(0,80)
 }).slice(0,5000)
}
async function make(kind,title,s){
 const lib=await import('./lib/office.mjs')
 if(!s.trim())throw Error('Add some content first.')
 if(kind==='Excel'){
 const wb=new lib.Excel.Workbook(),sh=wb.addWorksheet('Orbit',{views:[{state:'frozen',ySplit:1}]})
 const data=rows(s);if(!data.length)throw Error('No data rows found.')
 data.forEach((r,i)=>{
 const row=sh.addRow(r.map(x=>i&&/^-?(0|[1-9]\d{0,10})(\.\d+)?$/.test(x)?Number(x):x))
 row.height=i?32:28
 row.eachCell(c=>{c.font={name:'Calibri',size:11,bold:!i,color:{argb:i?'FF28243F':'FFFFFFFF'}};c.alignment={vertical:'middle',wrapText:true};c.fill={type:'pattern',pattern:'solid',fgColor:{argb:!i?'FF443580':i%2?'FFF0F0FA':'FFFFFFFF'}}})
 })
 sh.columns.forEach((col,i)=>col.width=Math.min(65,Math.max(17,...data.map(r=>(r[i]||'').length+3))))
 sh.autoFilter={from:{row:1,column:1},to:{row:1,column:sh.columnCount}}
 return [new Blob([await wb.xlsx.writeBuffer()]),'xlsx']
 }
 if(kind==='Word'){
 const d=new lib.Document({sections:[{children:[new lib.Paragraph({children:[new lib.TextRun({text:title,bold:true,size:42,color:'423381'})],spacing:{after:320}}),...s.split('\n').map(l=>new lib.Paragraph({children:[new lib.TextRun({text:l.replace(/^#+ /,''),size:l.startsWith('#')?30:23,bold:l.startsWith('#')})],spacing:{after:125}}))]}]})
 return [await lib.Packer.toBlob(d),'docx']
 }
 if(kind==='PowerPoint'){
 const ppt=new lib.Slides();ppt.layout='LAYOUT_WIDE';ppt.title=title
 const groups=s.trim().split(/\n\s*\n|\n---\n/).filter(x=>x.trim())
 const pages=[]
 for(const g of groups){
 const lines=g.trim().split('\n'),head=(lines.length>1?lines.shift():title).replace(/^#+ /,'')
 let text=lines.join('\n')
 while(text.length>580){let cut=text.lastIndexOf(' ',580);if(cut<280)cut=580;pages.push([head,text.slice(0,cut)]);text=text.slice(cut).trim()}
 pages.push([head,text])
 }
 if(pages.length>60)throw Error('Keep this deck under 60 content slides.')
 ;[[title,''],...pages].forEach(([h,content],i)=>{
 const slide=ppt.addSlide();slide.background={color:i?'F6F6FF':'16122E'}
 slide.addShape(ppt.ShapeType.rect,{x:0,y:0,w:.18,h:7.5,fill:{color:'8871EF'},line:{transparency:100}})
 function put(text,x,y,w,height,size,color,bold=false){slide.addText(text,{x,y,w,h:height,fontSize:size,fontFace:'Aptos',bold,color,margin:0,fit:'shrink',valign:'middle',breakLine:false})}
 put(i?title:'ORBIT    /    PRESENTATION',.85,.42,10,.46,14,i?'5745A3':'B5AEF6',true)
 put(h,.85,i?1:2.1,11.6,i?1.1:2.7,i?32:46,i?'231C41':'FFFFFF',true)
 if(i)put(content,.9,2.32,11.35,4.35,21,'383451')
 put(String(i+1).padStart(2,'0'),11.8,.42,.7,.46,14,i?'5745A3':'B5AEF6')
 })
 return [new Blob([await ppt.write({outputType:'arraybuffer'})]),'pptx']
 }
 throw Error('Unsupported format')
}
return {rows,make}
})()
if(typeof module!=='undefined')module.exports=OrbitDocs
