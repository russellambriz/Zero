export const id = () => crypto.randomUUID();
export const colors = ['#c4aa79','#a3afb3','#a1ad96','#ba9691','#aaa1bc','#3b2418','#4a2c20','#6b3a2a','#8a4b2d','#954535','#a0673f','#c08552','#c19a6b','#d8b894','#ebd9c3'];
export const colorNames = ['Gold','Silver','Sage','Rose','Lavender','Espresso','Dark chocolate','Mahogany','Cognac','Chestnut','Toffee','Caramel','Camel','Latte','Champagne'];
/** Page colours a notebook can use. On the light ones (Champagne, Latte, Camel) ink is shown in its dark counterpart; see inkFor in ink.js. */
export const papers = [['#101113','Midnight'],['#2a1a12','Espresso'],['#3a241b','Dark chocolate'],['#4f2b20','Mahogany'],['#5e3420','Cognac'],['#ebd9c3','Champagne'],['#d8b894','Latte'],['#c19a6b','Camel']];
export const DEFAULT_PAPER = papers[0][0];
/** Relative luminance 0..1 of a #rrggbb colour. */
export function luminance(hex){const c=[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255).map(v=>v<=.03928?v/12.92:((v+.055)/1.055)**2.4);return .2126*c[0]+.7152*c[1]+.0722*c[2];}
/** Very dark cover colours can't be drawn as thin accent lines on the dark UI: they fill the cover instead, with light lettering. */
export const isDarkColor = hex => luminance(hex) < .06;
/** The accent the interface uses inside a notebook: its cover colour, or champagne when that colour is too dark to see. */
export const accentFor = n => isDarkColor(n.color) ? '#ebd9c3' : n.color;
export function page(title='Untitled page', template='ruled') { return {id:id(),title,text:'',textV:TEXT_LAYOUT,template,strokes:[],createdAt:Date.now(),updatedAt:Date.now()}; }
export function notebook(title='Untitled notebook', collection=null, color=colors[0]) {return {id:id(),title,collection,color,favorite:false,pages:[page('First page')],createdAt:Date.now(),updatedAt:Date.now()};}
export function initialState() {const n=notebook('First thoughts');n.pages[0].title='A little room to begin';n.pages[0].text='Welcome to Zero.\n\nA quiet place for whatever is taking shape.\n\nWrite with your Pencil, make a sketch, or choose the text tool to type. Add a page whenever you need more room.\n\nYour notebooks stay in this browser. Export a backup to keep a copy you can take anywhere.';return {version:1,notebooks:[n],collections:[],settings:{pencilOnly:true,penColor:'#eee8db',penWidth:3},updatedAt:Date.now()};}
export function validateState(s) {
 if(!s || s.version!==1 || !Array.isArray(s.notebooks) || !Array.isArray(s.collections) || s.notebooks.length>2000) throw Error('This is not a supported Zero backup.');
 const ids=new Set(); const checkId=x=>{if(typeof x!=='string'||!/^[-a-zA-Z0-9_]{1,128}$/.test(x)||ids.has(x)) throw Error('Backup contains invalid or duplicate IDs.');ids.add(x);};
 const str=(x,n)=>typeof x==='string'&&x.length<=n;
 for(const c of s.collections) {checkId(c.id);if(!str(c.title,120))throw Error('Invalid collection.');}
 const collections=new Set(s.collections.map(c=>c.id));
 for(const n of s.notebooks){checkId(n.id);if(!str(n.title,120)||!/^#[0-9a-f]{6}$/i.test(n.color)||!Array.isArray(n.pages)||!n.pages.length||n.pages.length>2000||(n.collection!==null&&!collections.has(n.collection)))throw Error('Invalid notebook.');
 for(const p of n.pages){checkId(p.id);if(!str(p.title,160)||!str(p.text,200000)||!['dots','grid','ruled','blank'].includes(p.template)||!Array.isArray(p.strokes)||(p.photos!==undefined&&(!Array.isArray(p.photos)||p.photos.length>PHOTO_MAX)))throw Error('Invalid page.');
 for(const t of p.strokes){if(!['pen','highlighter'].includes(t.tool)||!/^#[0-9a-f]{6}$/i.test(t.color)||!Number.isFinite(t.width)||t.width<0.1||t.width>50||!Array.isArray(t.points)||!t.points.length)throw Error('Invalid ink.');for(const q of t.points)if(!Array.isArray(q)||q.length!==3||!q.every(Number.isFinite)||q[0]<-100||q[0]>1000||q[1]<-100||q[1]>1300||q[2]<0||q[2]>1)throw Error('Invalid ink points.');}}
 }
 for(const n of s.notebooks){n.pages.forEach(upgradeTextLayout);cleanCover(n);if(n.paper!==undefined&&!papers.some(([c])=>c===n.paper))delete n.paper;n.pages.forEach(cleanPhotos);}for(const e of s.trash||[]){if(!e||!e.data)continue;if(e.kind==='notebook'){cleanCover(e.data);(e.data.pages||[]).forEach(q=>{upgradeTextLayout(q);cleanPhotos(q);});}else{upgradeTextLayout(e.data);cleanPhotos(e.data);}}
 const settings=s.settings||{};s.settings={pencilOnly:settings.pencilOnly!==false,penColor:/^#[0-9a-f]{6}$/i.test(settings.penColor||'')?settings.penColor:'#eee8db',penWidth:Number.isFinite(settings.penWidth)?Math.max(1,Math.min(10,settings.penWidth)):3};
 if(s.trash!==undefined){if(!Array.isArray(s.trash)||s.trash.length>2000)throw Error('Invalid recently deleted data.');for(const entry of s.trash){checkId(entry.id);if(!['page','notebook'].includes(entry.kind)||!Number.isFinite(entry.deletedAt)||!entry.data)throw Error('Invalid deleted item.');const copy=structuredClone(entry.data);let book;if(entry.kind==='notebook'){copy.collection=null;book=copy;}else{if(!str(entry.bookTitle,120)||typeof entry.bookId!=='string'||!/^[-a-zA-Z0-9_]{1,128}$/.test(entry.bookId)||!Number.isInteger(entry.index)||entry.index<0)throw Error('Invalid deleted page.');book={id:'trash-wrapper',title:'Deleted page',collection:null,color:'#c4aa79',pages:[copy]};}validateState({version:1,notebooks:[book],collections:[]});}}
 return s;
}
export function duplicateNotebook(n){return {...structuredClone(n),id:id(),title:(n.title+' — copy').slice(0,120),pages:n.pages.map(p=>({...structuredClone(p),id:id()})),updatedAt:Date.now()};}
export function mergedState(current,incoming){validateState(incoming);const next=structuredClone(current);const map=new Map(),bookMap=new Map();for(const c of incoming.collections){const nc={id:id(),title:c.title};map.set(c.id,nc.id);next.collections.push(nc);}for(const n of incoming.notebooks){const nn=duplicateNotebook(n);nn.title=n.title;bookMap.set(n.id,nn.id);nn.collection=n.collection?map.get(n.collection):null;next.notebooks.push(nn);}next.trash??=[];for(const e of incoming.trash||[]){const copy=structuredClone(e);copy.id=id();if(copy.kind==='notebook'){copy.data=duplicateNotebook(copy.data);copy.data.title=e.data.title;copy.data.collection=map.get(e.data.collection)||null;}else{copy.data.id=id();copy.bookId=bookMap.get(e.bookId)||id();}next.trash.push(copy);}return validateState(next);}

/** A photo cover is an inline image (data URL) plus a focal point in percent. Anything else is dropped, never rejected, so a backup with an odd cover still imports. */
export const COVER_MAX=8*1024*1024;
export function validImageSrc(src){return typeof src==='string'&&src.length<=COVER_MAX&&/^data:image\/(jpeg|png|webp|gif);base64,[A-Za-z0-9+/]+={0,2}$/.test(src);}
export function validCover(c){return !!c&&typeof c==='object'&&validImageSrc(c.src)&&[c.x,c.y].every(v=>Number.isFinite(v)&&v>=0&&v<=100);}
export function cleanCover(n){if(n.cover===undefined)return n;n.cover=validCover(n.cover)?{src:n.cover.src,x:n.cover.x,y:n.cover.y}:null;return n;}

/** Photos placed on a page, in page coordinates (900 x 1200). Like covers, a malformed photo is dropped rather than rejecting the backup. */
export const PHOTO_MAX=60;
const num=(v,lo,hi)=>Number.isFinite(v)&&v>=lo&&v<=hi;
export function validPhoto(q){return !!q&&typeof q==='object'&&typeof q.id==='string'&&/^[-a-zA-Z0-9_]{1,128}$/.test(q.id)&&validImageSrc(q.src)&&num(q.w,8,2400)&&num(q.h,8,3200)&&num(q.x,-2400,900)&&num(q.y,-3200,1200)&&(q.front===undefined||typeof q.front==='boolean');}
export function cleanPhotos(p){if(!p||p.photos===undefined)return p;p.photos=Array.isArray(p.photos)?p.photos.filter(validPhoto).slice(0,PHOTO_MAX).map(q=>({id:q.id,src:q.src,x:q.x,y:q.y,w:q.w,h:q.h,...(q.front?{front:true}:{})})):[];return p;}

/** Typed text used to start on the third ruled line; since layout 2 it starts on the first. Pages
 * written before that get two blank lines in front of their text, so it stays exactly where it was
 * (next to any handwriting) and the top two lines become usable. Runs on load and on import. */
export const TEXT_LAYOUT=2;
export function upgradeTextLayout(p){if(!p||p.textV===TEXT_LAYOUT)return p;if(typeof p.text==='string'&&p.text.length&&p.text.length<=199998)p.text='\n\n'+p.text;p.textV=TEXT_LAYOUT;return p;}
