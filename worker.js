// Delivery Manager · Cloudflare Worker v2
// ?url=ENLACE  -> coordenadas de un enlace de Google Maps (corto o largo)
// ?q=DIRECCIÓN -> coordenadas de una dirección escrita
// Opcional: variable secreta GOOGLE_KEY (Geocoding API) para máxima precisión.
const CORS={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Methods':'GET,OPTIONS','Access-Control-Allow-Headers':'*','Content-Type':'application/json; charset=utf-8'};
const J=(o,s=200)=>new Response(JSON.stringify(o),{status:s,headers:CORS});
const UA='Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36';
const okHost=u=>{try{const x=new URL(u);return /^https?:$/.test(x.protocol)&&/(^|\.)(google\.[a-z.]+|goo\.gl|g\.co)$/i.test(x.hostname)}catch(e){return false}};
const valid=c=>!!c&&Math.abs(c[0])<=90&&Math.abs(c[1])<=180&&!(c[0]===0&&c[1]===0);
function coordsIn(t){t=String(t||'');let m;
 if((m=t.match(/!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/)))return[+m[1],+m[2]];
 if((m=t.match(/@(-?\d+\.\d+),(-?\d+\.\d+)/)))return[+m[1],+m[2]];
 if((m=t.match(/[?&](?:q|ll|query|center|destination|daddr)=(-?\d+\.\d+)(?:,|%2C)(-?\d+\.\d+)/i)))return[+m[1],+m[2]];
 if((m=t.match(/center=(-?\d+\.\d+)%2C(-?\d+\.\d+)/i)))return[+m[1],+m[2]];
 if((m=t.match(/\[null,null,(-?\d+\.\d+),(-?\d+\.\d+)\]/)))return[+m[1],+m[2]];
 return null}
const placeOf=u=>{const m=String(u).match(/\/maps\/place\/([^/@?]+)/);if(!m)return'';try{return decodeURIComponent(m[1].replace(/\+/g,' '))}catch(e){return''}};
const good=(c,url,source,approx,name)=>({success:true,lat:c[0],lng:c[1],resolvedUrl:url,source,approx:!!approx,name:name||placeOf(url)});
async function follow(start){let cur=start,html='';for(let i=0;i<8;i++){if(!okHost(cur))break;
 const r=await fetch(cur,{redirect:'manual',headers:{'User-Agent':UA,'Accept-Language':'es-PE,es;q=0.9','Cookie':'CONSENT=YES+1; SOCS=CAI'}}),loc=r.headers.get('location');
 if(r.status>=300&&r.status<400&&loc){let nx=new URL(loc,cur).toString();try{const x=new URL(nx);if(/consent\.google/i.test(x.hostname)&&x.searchParams.get('continue'))nx=x.searchParams.get('continue')}catch(e){}cur=nx;const c=coordsIn(cur);if(valid(c))return{url:cur,c};continue}
 html=await r.text();break}
 const c=coordsIn(cur),h=coordsIn(html);return{url:cur,c:valid(c)?c:valid(h)?h:null}}
async function resolveLink(link){if(!okHost(link))return{success:false,error:'Solo se aceptan enlaces de Google Maps'};const d=coordsIn(link);if(valid(d))return good(d,link,'url');const r=await follow(link);return r.c?good(r.c,r.url,'google-maps'):{success:false,error:'No encontré coordenadas en ese enlace'}}
async function geocode(q,env,bias){if(q.length<4)return{success:false,error:'Dirección muy corta'};
 if(env&&env.GOOGLE_KEY){try{const r=await fetch('https://maps.googleapis.com/maps/api/geocode/json?address='+encodeURIComponent(q)+'&region=pe&language=es&key='+env.GOOGLE_KEY),j=await r.json();if(j.status==='OK'&&j.results&&j.results[0]){const g=j.results[0],l=g.geometry.location;return good([l.lat,l.lng],'https://www.google.com/maps/search/?api=1&query='+l.lat+','+l.lng,'google-api',g.geometry.location_type==='APPROXIMATE'||g.partial_match===true,g.formatted_address)}}catch(e){}}
 try{const r=await follow('https://www.google.com/maps/search/?api=1&hl=es&query='+encodeURIComponent(q));if(r.c){const exact=/!3d-?\d+\.\d+!4d/.test(r.url)||/\/maps\/place\//.test(r.url);return good(r.c,r.url,'google-maps',!exact)}}catch(e){}
 try{const v=bias?`&viewbox=${bias[1]-.5},${bias[0]+.5},${bias[1]+.5},${bias[0]-.5}`:'',r=await fetch('https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&countrycodes=pe&q='+encodeURIComponent(q)+v,{headers:{'User-Agent':'DeliveryManager/1.0 (app personal)','Accept-Language':'es'}}),j=await r.json();if(j&&j[0])return good([+j[0].lat,+j[0].lon],'https://www.openstreetmap.org/?mlat='+j[0].lat+'&mlon='+j[0].lon,'osm',true,j[0].display_name)}catch(e){}
 return{success:false,error:'No pude ubicar la dirección'}}
export default{async fetch(req,env){if(req.method==='OPTIONS')return new Response(null,{headers:CORS});const u=new URL(req.url),q=u.searchParams.get('q'),link=u.searchParams.get('url'),la=parseFloat(u.searchParams.get('lat')),ln=parseFloat(u.searchParams.get('lng'));
 try{if(q)return J(await geocode(q.trim().slice(0,200),env,Number.isFinite(la)&&Number.isFinite(ln)?[la,ln]:null));if(link)return J(await resolveLink(link));return J({success:false,error:'Falta el parámetro url o q'},400)}catch(e){return J({success:false,error:String(e&&e.message||e)},500)}}};
