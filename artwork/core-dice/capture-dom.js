// Development preview export of the app's own rendered HUD. No player saves.
const resources = new Map();
async function inlineResource(url) {
    if (url.startsWith('data:') || url.startsWith('#')) return url;
    if (!resources.has(url)) resources.set(url, (async()=>{
        const blob = await (await fetch(url)).blob();
        return await new Promise(resolve=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.readAsDataURL(blob);});
    })());
    return resources.get(url);
}
async function inlineUrls(value) {
    const urls=[...value.matchAll(/url\(["']?([^"')]+)["']?\)/g)];
    for(const match of urls) value=value.replace(match[0],`url("${await inlineResource(match[1])}")`);
    return value;
}
export async function exportElement(element, name, canvasImages = new Map()) {
    const copy=element.cloneNode(true), originals=[element,...element.querySelectorAll('*')], clones=[copy,...copy.querySelectorAll('*')];
    await Promise.all(originals.map(async(original,i)=>{
        const clone=clones[i], computed=getComputedStyle(original);
        for(const property of computed) {
            if(property.startsWith('--')) continue;
            const value=computed.getPropertyValue(property);
            clone.style.setProperty(property,value.includes('url(')?await inlineUrls(value):value);
        }
        if(clone instanceof HTMLImageElement && original.currentSrc) clone.src=await inlineResource(original.currentSrc);
        if(original instanceof HTMLCanvasElement && canvasImages.has(original)) {
            const image=document.createElement('img');
            image.src=canvasImages.get(original);image.style.cssText=clone.style.cssText;
            image.width=original.width;image.height=original.height;clone.replaceWith(image);
        }
    }));
    const bounds=element.getBoundingClientRect(), width=Math.ceil(bounds.width),height=Math.ceil(bounds.height);
    Object.assign(copy.style,{position:'relative',left:'0px',top:'0px',right:'auto',bottom:'auto',margin:'0px',transform:'none',width:width+'px',height:height+'px'});
    const html=new XMLSerializer().serializeToString(copy);
    const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><foreignObject width="100%" height="100%">${html}</foreignObject></svg>`;
    const image=new Image();
    image.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg);
    await image.decode();
    const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;
    canvas.getContext('2d').drawImage(image,0,0);
    const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));
    if(!blob) throw new Error('HUD export produced no PNG');
    const result=await fetch(`http://127.0.0.1:8127/${name}`,{method:'POST',body:blob});
    if(!result.ok)throw new Error(`${name} export: ${result.status}`);
}
