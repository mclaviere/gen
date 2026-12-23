'use strict';
const $=id=>document.getElementById(id), E=(tag,cls,text)=>{const a=document.createElement(tag);if(cls)a.className=cls;if(text!=null)a.textContent=text;return a}, S=(tag,attrs={})=>{const a=document.createElementNS('http://www.w3.org/2000/svg',tag);Object.entries(attrs).forEach(([k,v])=>a.setAttribute(k,v));return a};
const labelType={BIRT:'Naissance',CHR:'Baptême',BAPM:'Baptême',DEAT:'Décès',BURI:'Inhumation',RESI:'Résidence',MARR:'Mariage',MARB:'Bans',EVEN:'Événement'};
let maxDepth=14,data,people,byId,departments,matching=[],matchingSet=new Set(),context=new Set(),townGroups=[],state={start:1500,end:2026,branch:'all',undated:true,search:'',view:'tree',town:null,selected:null,region:'metro',focus:null,treeDepth:3,moreRoots:false},collapsed=new Set(),opened=new Set(),viewbox=[-130,-4900,1100,1100],drag=null,regionManual=false;
const branchName=k=>k==='maternal'?'Maternelle':k==='paternal'?'Paternelle':k==='self'?'Mathieu':'Non rattaché';
const branchClass=p=>p.branches.length===1&&p.branches[0]==='maternal'?'maternal':p.branches.length===1&&p.branches[0]==='paternal'?'paternal':'';
const fmt=p=>p.birth||p.death?(p.dateLabel||p.birth||'?')+' – '+(p.death||'?'):'Dates inconnues';
const norm=s=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
const inBranch=p=>state.branch==='all'||p.branches.includes(state.branch)||p.id===data.root;
const hasDates=p=>p.from!=null||p.to!=null;
function inPeriod(p){if(!hasDates(p))return state.undated;return (p.from??p.to)<=state.end&&(p.to??p.from)>=state.start}
function inSearch(p){return !state.search||norm(p.name).includes(norm(state.search))}
function years(){const a=+(state.start),b=+(state.end);$('period').textContent=a+' – '+b;$('yearStart').value=a;$('yearEnd').value=b;$('fromNum').value=a;$('toNum').value=b;$('rail').style.left=((a-1500)/526*100)+'%';$('rail').style.right=((2026-b)/526*100)+'%'}
function pointEvents(p){return p.events.filter(e=>e.geo&&(!e.year|| (e.year>=state.start&&e.year<=state.end) || (p.birth&&p.death&&inPeriod(p))))}
function update({fit=true}={}){
 years();let candidates=people.filter(p=>inBranch(p)&&inPeriod(p)&&inSearch(p));
 townGroups=makeTowns(candidates);matching=state.town?candidates.filter(p=>pointEvents(p).some(e=>e.geo.id===state.town)):candidates;matchingSet=new Set(matching.map(p=>p.id));
 if(state.town&&!townGroups.some(g=>g.id===state.town)){state.town=null;matching=candidates;matchingSet=new Set(matching.map(p=>p.id))}
 context=new Set();const memo=new Map();function includes(k,vis=new Set()){if(vis.has(k))return false;if(memo.has(k))return memo.get(k);const p=byId.get(k);if(!p||!inBranch(p))return false;let yes=matchingSet.has(k);for(const parent of p.parents)yes=includes(parent,new Set([...vis,k]))||yes;if(yes)context.add(k);memo.set(k,yes);return yes}
 includes(data.root);for(const p of matching)includes(p.id);
 renderStats();renderTree();renderTowns();
 if(!regionManual){const hasMetro=townGroups.some(g=>g.coord[1]>0);state.region=hasMetro?'metro':townGroups.some(g=>g.dept==='974')?'reunion':'metro'}
 if(fit)fitMap();renderMap();renderDetails()
}
function renderStats(){const n=people.filter(p=>inBranch(p)&&inSearch(p)&&!hasDates(p)).length;$('undatedHint').textContent=n+' personne'+(n===1?'':'s')+' sans repère chronologique dans cette branche et recherche.';let located=matching.filter(p=>pointEvents(p).length).length;let gens=new Set(matching.map(p=>p.depth).filter(x=>x!=null)).size;$('statbar').replaceChildren();for(const [n,l] of [[matching.length,'personnes'],[located,'localisées'],[gens,'générations']]){let box=E('div');box.append(E('b','',n),E('span','',l));$('statbar').append(box)}}
let treeCamera={x:0,y:0,k:1}, treeWorld=null, treeStage=null, treePad={x:0,y:0}, treeBounds={w:1,h:1}, treeKey='', treeNodes=[], treePointers=new Map(), treeGesture=null, treeSuppress=0;
function treeViewport(){return $('tree')}
function applyTreeCamera(){
 if(!treeWorld||!treeStage)return;
 const v=treeViewport(),k=treeCamera.k;
 treePad={x:v.clientWidth/2,y:v.clientHeight/2};
 treeStage.style.width=Math.ceil(treeBounds.w*k+2*treePad.x)+'px';
 treeStage.style.height=Math.ceil(treeBounds.h*k+2*treePad.y)+'px';
 treeWorld.style.transform='translate('+treePad.x+'px,'+treePad.y+'px) scale('+k+')';
 treeWorld.classList.toggle('overview',k<.22);
 v.scrollLeft=treePad.x-treeCamera.x;v.scrollTop=treePad.y-treeCamera.y;
 treeCamera.x=treePad.x-v.scrollLeft;treeCamera.y=treePad.y-v.scrollTop;
 $('treeZoomLabel').textContent=Math.round(k*100)+'%';
 syncTreeNavigation();
}
function syncTreeNavigation(){
 if(!treeWorld)return;
 let v=treeViewport(),max=v.scrollWidth-v.clientWidth;
 $('treeScrollX').value=max>0?Math.round(v.scrollLeft/max*1000):0;
 const x0=-treeCamera.x/treeCamera.k,y0=-treeCamera.y/treeCamera.k,x1=x0+v.clientWidth/treeCamera.k,y1=y0+v.clientHeight/treeCamera.k;const visible=treeNodes.filter(n=>n.generation!=null&&n.x+n.w>x0&&n.x<x1&&n.y+n.h>y0&&n.y<y1).map(n=>n.generation+1);$('visibleGen').textContent=visible.length?' · À l’écran : '+Math.min(...visible)+'–'+Math.max(...visible):'';
 updateMinimap();
}
function jumpGeneration(depth){
 if(!Number.isFinite(depth))return;
 if(state.selected||relationHover)clearRelations();
 let nodes=treeNodes.filter(n=>n.generation===depth);
 if(!nodes.length){state.treeDepth=maxDepth;$('depth').value=String(maxDepth);state.focus=null;state.search='';$('search').value='';state.view='tree';treeKey='';document.querySelectorAll('[data-view]').forEach(x=>x.classList.toggle('active',x.dataset.view==='tree'));update({fit:false});nodes=treeNodes.filter(n=>n.generation===depth)}
 if(!nodes.length){$('jumpGen').value='';return}
 nodes.sort((a,b)=>a.y-b.y);const n=nodes[Math.floor(nodes.length/2)],v=treeViewport();treeCamera.k=Math.max(.85,Math.min(1.25,treeCamera.k));treeCamera.x=v.clientWidth/2-(n.x+n.w/2)*treeCamera.k;treeCamera.y=v.clientHeight/2-(n.y+n.h/2)*treeCamera.k;applyTreeCamera();$('jumpGen').value=String(depth);
}
function fitTreeBoard(){
 if(!treeWorld)return;let v=treeViewport(),w=v.clientWidth,h=v.clientHeight;if(!w||!h)return;
 treeCamera.k=Math.max(.006,Math.min(1,(w-36)/treeBounds.w,(h-40)/treeBounds.h));
 treeCamera.x=(w-treeBounds.w*treeCamera.k)/2;treeCamera.y=(h-treeBounds.h*treeCamera.k)/2;applyTreeCamera();
}
function zoomTreeAt(f,px,py){
 if(!treeWorld)return;
 let v=treeViewport(),old=treeCamera.k,k=Math.max(.006,Math.min(3,old*f));
 if(px==null){px=v.clientWidth/2;py=v.clientHeight/2}
 treeCamera.x=px-(px-treeCamera.x)*k/old;treeCamera.y=py-(py-treeCamera.y)*k/old;treeCamera.k=k;applyTreeCamera();
}
function resetTreeViewport(){treeKey='';renderTree()}
function drawMiniMap(){
 const mini=$('minimap');mini.replaceChildren();if(!treeWorld||!treeNodes.length){mini.classList.remove('show');return}
 mini.classList.add('show');mini.setAttribute('viewBox','0 0 '+treeBounds.w+' '+treeBounds.h);mini.setAttribute('preserveAspectRatio','none');
 for(const n of treeNodes){mini.append(S('rect',{x:n.x,y:n.y,width:n.w,height:n.h,rx:3,fill:n.branch==='maternal'?'#b15c3b':n.branch==='paternal'?'#1f5f83':'#8c9f96',opacity:'.72'}))}
 mini.append(S('rect',{id:'minimapView',fill:'#ffffff33',stroke:'#182f36','stroke-width':'1.4','vector-effect':'non-scaling-stroke'}));updateMinimap();
}
function updateMinimap(){
 let r=$('minimapView'),v=treeViewport();if(!r)return;
 r.setAttribute('x',-treeCamera.x/treeCamera.k);r.setAttribute('y',-treeCamera.y/treeCamera.k);
 r.setAttribute('width',v.clientWidth/treeCamera.k);r.setAttribute('height',v.clientHeight/treeCamera.k);
}
function wireTreeBoard(){
 const v=treeViewport();
 let point=e=>{let b=v.getBoundingClientRect();return {x:e.clientX-b.left,y:e.clientY-b.top}};
 v.addEventListener('scroll',()=>{if(!treeWorld||!treeStage)return;treeCamera.x=treePad.x-v.scrollLeft;treeCamera.y=treePad.y-v.scrollTop;syncTreeNavigation()},{passive:true});
 v.addEventListener('wheel',e=>{
   if(!treeWorld)return;
   if(e.ctrlKey||e.metaKey){e.preventDefault();let p=point(e),d=e.deltaMode===1?e.deltaY*20:e.deltaY;zoomTreeAt(Math.exp(-Math.max(-160,Math.min(160,d))*.002),p.x,p.y);return}
   // Native scrolling both axes, including trackpads. Shift-wheel moves across generations.
   if(e.shiftKey&&Math.abs(e.deltaY)>Math.abs(e.deltaX)){e.preventDefault();v.scrollLeft+=e.deltaMode===1?e.deltaY*20:e.deltaY}
 },{passive:false});
 $('treeScrollX').oninput=e=>{if(!treeWorld)return;v.scrollLeft=(v.scrollWidth-v.clientWidth)*(+e.target.value/1000);treeCamera.x=treePad.x-v.scrollLeft;syncTreeNavigation()};
 $('jumpGen').onchange=e=>{if(e.target.value!=='')jumpGeneration(+e.target.value)};
 v.addEventListener('pointerdown',e=>{
   if(!treeWorld||e.pointerType==='mouse'&&e.button!==0)return;
   const p=point(e);if(p.x>=v.clientWidth||p.y>=v.clientHeight)return;treePointers.set(e.pointerId,p);
   if(treePointers.size===1){treeGesture={start:p,last:p,moved:false};}
   else if(treePointers.size===2){let [a,b]=[...treePointers.values()];treeGesture={moved:true,distance:Math.hypot(a.x-b.x,a.y-b.y),center:{x:(a.x+b.x)/2,y:(a.y+b.y)/2}};v.classList.add('panning')}
   if(!e.target.closest('button')){try{v.setPointerCapture(e.pointerId)}catch{}}
 });
 v.addEventListener('pointermove',e=>{
   if(!treePointers.has(e.pointerId)||!treeGesture)return;
   const p=point(e);treePointers.set(e.pointerId,p);
   if(treePointers.size>=2){let [a,b]=[...treePointers.values()],dist=Math.max(1,Math.hypot(a.x-b.x,a.y-b.y)),center={x:(a.x+b.x)/2,y:(a.y+b.y)/2};if(treeGesture.distance){treeCamera.x+=center.x-treeGesture.center.x;treeCamera.y+=center.y-treeGesture.center.y;zoomTreeAt(dist/treeGesture.distance,center.x,center.y)}treeGesture.distance=dist;treeGesture.center=center;treeGesture.moved=true;return}
   if(!treeGesture.last){treeGesture={start:p,last:p,moved:true};return}
   if(!treeGesture.moved&&Math.hypot(p.x-treeGesture.start.x,p.y-treeGesture.start.y)>4){treeGesture.moved=true;v.classList.add('panning');try{v.setPointerCapture(e.pointerId)}catch{}}
   if(treeGesture.moved){treeCamera.x+=p.x-treeGesture.last.x;treeCamera.y+=p.y-treeGesture.last.y;applyTreeCamera()}
   treeGesture.last=p;
 });
 const end=e=>{if(!treePointers.has(e.pointerId))return;treePointers.delete(e.pointerId);if(treeGesture?.moved)treeSuppress=Date.now()+250;if(treePointers.size===1){let p=[...treePointers.values()][0];treeGesture={start:p,last:p,moved:true}}else if(!treePointers.size){treeGesture=null;v.classList.remove('panning')}};
 v.addEventListener('pointerup',end);v.addEventListener('pointercancel',end);v.addEventListener('lostpointercapture',end);
 v.addEventListener('click',e=>{if(Date.now()<treeSuppress){e.preventDefault();e.stopPropagation()}},true);
 v.addEventListener('keydown',e=>{if(!treeWorld||e.target!==v)return;let dx=0,dy=0;if(e.key==='ArrowLeft')dx=70;else if(e.key==='ArrowRight')dx=-70;else if(e.key==='ArrowUp')dy=70;else if(e.key==='ArrowDown')dy=-70;else if(e.key==='+'||e.key==='='){zoomTreeAt(1.25);e.preventDefault();return}else if(e.key==='-'){zoomTreeAt(.8);e.preventDefault();return}else return;treeCamera.x+=dx;treeCamera.y+=dy;applyTreeCamera();e.preventDefault()});
 $('minimap').addEventListener('pointerdown',e=>{if(!treeWorld)return;e.preventDefault();e.stopPropagation();let b=$('minimap').getBoundingClientRect(),x=(e.clientX-b.left)/b.width*treeBounds.w,y=(e.clientY-b.top)/b.height*treeBounds.h;treeCamera.x=v.clientWidth/2-x*treeCamera.k;treeCamera.y=v.clientHeight/2-y*treeCamera.k;applyTreeCamera()});
 $('fitTree').onclick=fitTreeBoard;$('treePlus').onclick=()=>zoomTreeAt(1.3);$('treeMinus').onclick=()=>zoomTreeAt(1/1.3);
}

let relationCards=[],relationEdges=[],relationHover=null;
function showRelations(id,occurrence=null){
 const bar=$('relationBar'),txt=$('relationText'),btn=$('clearRelation');
 btn.hidden=!state.selected;
 if(!id||!byId.has(id)||!treeWorld){
   if(treeWorld)treeWorld.classList.remove('relation-active');
   for(const c of relationCards)c.el.classList.remove('relation-focus','relation-parent','relation-child','relation-dim');
   for(const e of relationEdges){e.el.classList.remove('edge-active','edge-dim');e.ports.forEach(p=>p.classList.remove('port-active','edge-dim'))}
   txt.replaceChildren();let lead=E('strong','','Lecture : ');txt.append(lead,document.createTextNode('enfants à gauche, parents à droite. Survole une carte pour suivre ses liens directs.'));return;
 }
 const person=byId.get(id),focused=new Set(relationCards.filter(c=>c.id===id&&(!occurrence||c.key===occurrence)).map(c=>c.key));
 if(!focused.size){showRelations(null);return}
 const parentKeys=new Set(),childKeys=new Set();
 treeWorld.classList.add('relation-active');
 for(const e of relationEdges){const isChild=focused.has(e.childKey),isParent=focused.has(e.parentKey),active=isChild||isParent;
   e.el.classList.toggle('edge-active',active);e.el.classList.toggle('edge-dim',!active);
   e.ports.forEach(p=>{p.classList.toggle('port-active',active);p.classList.toggle('edge-dim',!active)});
   if(active){if(isChild)parentKeys.add(e.parentKey);if(isParent)childKeys.add(e.childKey);e.el.parentNode.append(e.el,...e.ports)}
 }
 for(const c of relationCards){
   c.el.classList.toggle('relation-focus',focused.has(c.key));c.el.classList.toggle('relation-parent',parentKeys.has(c.key));c.el.classList.toggle('relation-child',childKeys.has(c.key));
   c.el.classList.toggle('relation-dim',!focused.has(c.key)&&!parentKeys.has(c.key)&&!childKeys.has(c.key));
 }
 let parents=person.parents.map(x=>byId.get(x)?.name).filter(Boolean);
 let children=people.filter(p=>p.parents.includes(id)).map(p=>p.name);
 txt.replaceChildren(E('strong','',person.name),E('span','relation-group','Parents : '+(parents.join(' · ')||'non identifiés')),E('span','relation-group','Enfants dans le dossier : '+(children.join(' · ')||'aucun renseigné')));
}
function clearRelations(){state.selected=null;relationHover=null;showRelations(null);document.querySelectorAll('.pedigree-card.selected').forEach(e=>e.classList.remove('selected'));renderDetails()}

function renderTree(){
 const el=$('tree'),oldX=el.scrollLeft,oldY=el.scrollTop;el.replaceChildren();treeWorld=null;treeStage=null;relationCards=[];relationEdges=[];relationHover=null;el.classList.remove('board-view');$('relationBar').hidden=true;$('boardNav').hidden=true;$('boardHint').hidden=true;$('minimap').classList.remove('show');
 const filtered=state.start!==1500||state.end!==2026||state.town||!state.undated;
 let status=matching.length+' personne'+(matching.length===1?'':'s')+' dans la sélection'+(state.town?' · '+(townGroups.find(g=>g.id===state.town)?.town||'commune'):'');
 $('treeStatus').textContent=status;
 if(!matching.length){treeKey='';el.append(E('div','empty','Aucune personne ne correspond à ces filtres.'));return}
 function listRow(p){let r=E('div','noderow'+(state.selected===p.id?' selected':''));let b=E('span','branchbar '+branchClass(p));let btn=E('button','personlink');btn.append(E('strong','',p.name),E('small','',fmt(p)+' · '+(p.depth==null?'hors ascendance':'Génération '+(p.depth+1))));btn.onclick=()=>selectPerson(p.id);let par=E('button','parentsbutton','Parents');par.disabled=!p.parents.length;par.onclick=()=>focusTree(p.id);r.append(b,btn,par);return r}
 if(state.view==='list'||(state.search&&!state.focus)){treeKey='';
   let sorted=[...matching].sort((a,b)=>(a.depth??99)-(b.depth??99)||(a.birth??9999)-(b.birth??9999)||a.name.localeCompare(b.name));let depth=undefined;for(const p of sorted){if(depth!==p.depth){depth=p.depth;el.append(E('div','generation',depth===null?'Personnes hors ascendance directe':'Génération '+(depth+1)))}el.append(listRow(p))}return;
 }
 const canShow=p=>p&&inBranch(p)&&(state.undated||hasDates(p))&&(!filtered||state.focus||matchingSet.has(p.id));
 let roots=[];
 if(state.focus&&byId.has(state.focus)&&inBranch(byId.get(state.focus)))roots=[state.focus];
 else if(filtered){
   // Forest roots are the youngest people in each visible connected component.
   const hasChild=new Set();for(const p of matching)for(const id of p.parents)if(matchingSet.has(id))hasChild.add(id);
   roots=matching.filter(p=>!hasChild.has(p.id)).sort((a,b)=>(a.depth??999)-(b.depth??999)||(b.birth??0)-(a.birth??0)||a.name.localeCompare(b.name)).map(p=>p.id);
 }else roots=[data.root];
 if(!roots.length)roots=[matching[0].id];
 if(state.focus){$('treeStatus').textContent=status+' · Ascendance de '+byId.get(state.focus).name}
 const shell=E('div','pedigree-shell');shell.id='pedigreeWorld';treeWorld=shell;treeNodes=[];el.classList.add('board-view');$('boardHint').hidden=false;$('boardNav').hidden=false;$('relationBar').hidden=false;treeStage=E('div','board-stage');treeStage.append(shell);el.append(treeStage);
 const rendered=new Set(),CARD_W=204,CARD_H=92,GAP_X=100,GAP_Y=14,HEAD=40;
 let visibleCount=0,worldY=0,worldW=0,treeAnchor=null;
 function renderRoot(root,idx){
   // Parents of every child are grouped consecutively. Repeated ancestors get their own card
   // so separate descent lines cannot merge or cross ambiguously. A repeated card is a leaf.
   let nodes=[],links=[],levels=[],seen=new Set();
   function layout(id,depth,path,fromChild=null){
     let p=byId.get(id);if(!p||path.has(id)||(!canShow(p)&&depth>0))return null;
     let key=id+'@'+depth,duplicate=seen.has(key);seen.add(key);
     const node={p,depth,key:'r'+idx+'-'+worldY+'-'+nodes.length,fromChild,x:depth*(CARD_W+GAP_X),y:0,duplicate};nodes.push(node);rendered.add(id);visibleCount++;
     (levels[depth]??=[]).push(node);
     if(depth<state.treeDepth&&!duplicate)for(const par of p.parents){const a=layout(par,depth+1,new Set([...path,id]),node.key);if(a)links.push([node,a])}
     return node;
   }
   if(!layout(root,0,new Set()))return;
   const cols=levels.length;
   const levelHeights=levels.map(level=>level.reduce((total,node,i)=>total+CARD_H+(i?GAP_Y+(node.fromChild!==level[i-1].fromChild?12:0):0),0));
   const tallest=Math.max(...levelHeights),height=HEAD+tallest+10,width=(cols-1)*(CARD_W+GAP_X)+CARD_W+10;
   // For each pair, the two parents stay next to one another; the extra gap separates families.
   for(let d=0;d<levels.length;d++){let y=HEAD+(tallest-levelHeights[d])/2;levels[d].forEach((node,index)=>{if(index)y+=GAP_Y+(node.fromChild!==levels[d][index-1].fromChild?12:0);node.y=y;y+=CARD_H})}
   if(!treeAnchor)treeAnchor={x:0,y:levels[0][0].y+worldY+CARD_H/2};
   let section=E('div','pedigree-section');section.style.position='absolute';section.style.top=worldY+'px';section.style.left='0px';section.style.width=width+'px';
   let titleH=0;if(roots.length>1){let title=E('div','pedigree-component',byId.get(root).name);title.append(E('small','',fmt(byId.get(root))));section.append(title);titleH=42}
   let board=E('div','pedigree-board');board.style.width=width+'px';board.style.height=height+'px';section.append(board);
   for(let d=0;d<cols;d++){let h=E('div','pedigree-head',d===0?'Point de départ':d===1?'Parents':d===2?'Grands-parents':'Génération +'+d);h.style.left=(d*(CARD_W+GAP_X))+'px';h.style.width=CARD_W+'px';board.append(h)}
   let svg=S('svg',{class:'pedigree-lines',width,height,viewBox:'0 0 '+width+' '+height,'aria-hidden':'true'});
   const outgoing=new Map();for(const [a,b] of links){if(!outgoing.has(a.key))outgoing.set(a.key,[]);outgoing.get(a.key).push(b.key)}
   for(const [a,b] of links){
     let siblings=outgoing.get(a.key),pos=siblings.indexOf(b.key),offset=(pos-(siblings.length-1)/2)*23;
     let x1=a.x+CARD_W,y1=a.y+CARD_H/2+offset,x2=b.x,y2=b.y+CARD_H/2;
     let color=branchClass(b.p)==='maternal'?'#b15c3b':branchClass(b.p)==='paternal'?'#1f5f83':'#63766e';
     // Cubic links have distinct source ports and never share a vertical trunk.
     const path=S('path',{d:'M'+x1+' '+y1+' C'+(x1+GAP_X*.52)+' '+y1+' '+(x2-GAP_X*.52)+' '+y2+' '+x2+' '+y2,fill:'none',stroke:color,class:'relation-edge','stroke-width':'2.3','stroke-linecap':'round','data-child':a.p.id,'data-parent':b.p.id});
     const ports=[S('circle',{cx:x1,cy:y1,r:3.7,fill:color,class:'relation-port'}),S('circle',{cx:x2,cy:y2,r:3.7,fill:color,class:'relation-port'})];
     svg.append(path,...ports);relationEdges.push({el:path,ports,childKey:a.key,parentKey:b.key});
   }board.append(svg);
   for(const n of nodes){let p=n.p,card=E('div','pedigree-card '+branchClass(p)+(state.selected===p.id?' selected':'')+(!matchingSet.has(p.id)?' context-card':''));card.style.left=n.x+'px';card.style.top=n.y+'px';card.style.width=CARD_W+'px';card.style.height=CARD_H+'px';card.dataset.person=p.id;card.dataset.key=n.key;relationCards.push({el:card,id:p.id,key:n.key});card.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse'&&!treeViewport().classList.contains('panning')){relationHover=n.key;showRelations(p.id,n.key)}});card.addEventListener('pointerleave',()=>{relationHover=null;showRelations(state.selected)});card.addEventListener('focusin',()=>showRelations(p.id,n.key));card.addEventListener('focusout',()=>{if(!card.contains(document.activeElement))showRelations(state.selected)});
    let button=E('button','pedigree-name');button.title=p.name+(n.duplicate?' · Ancêtre déjà représenté dans une autre lignée':'');button.append(E('strong','',p.name),E('small','',fmt(p)));button.onclick=()=>selectPerson(p.id);card.append(button);
    let footer=E('div','pedigree-footer');footer.append(E('span','',p.depth==null?'Hors ascendance':p.depth===0?'Mathieu · Gén. 1':'Gén. '+(p.depth+1)+(n.duplicate?' · déjà présent':'')));
    if(p.parents.some(id=>byId.has(id)&&inBranch(byId.get(id)))){let b=E('button','parentsbutton',n.duplicate?'Voir parents':'Parents');b.title='Remonter depuis '+p.name;b.onclick=()=>focusTree(p.id);footer.append(b)}
    card.append(footer);board.append(card);treeNodes.push({x:n.x,y:n.y+worldY+titleH,w:CARD_W,h:CARD_H,branch:branchClass(p),generation:p.depth});
   }
   shell.append(section);worldY+=height+titleH+24;worldW=Math.max(worldW,width);
 }
 for(let idx=0;idx<roots.length;idx++)if(!rendered.has(roots[idx]))renderRoot(roots[idx],idx);
 // At maximum depth, show records outside the root's proven visual path as isolated components.
 if(!state.focus&&state.treeDepth>=maxDepth){for(const p of matching)if(!rendered.has(p.id))renderRoot(p.id,0)}
 treeBounds={w:Math.max(worldW,220),h:Math.max(worldY,100)};
 shell.style.width=treeBounds.w+'px';shell.style.height=treeBounds.h+'px';
 $('treeStatus').textContent+=' · '+rendered.size+' personnes représentées';
 const key=[state.branch,state.start,state.end,state.town,state.focus,state.treeDepth,state.undated,matching.length].join('|');
 drawMiniMap();if(key!==treeKey){treeKey=key;const v=treeViewport(),fit=Math.min((v.clientWidth-36)/treeBounds.w,(v.clientHeight-40)/treeBounds.h);if(fit<.48&&treeAnchor){treeCamera.k=.8;treeCamera.x=24-treeAnchor.x*.8;treeCamera.y=v.clientHeight/2-treeAnchor.y*.8;applyTreeCamera()}else fitTreeBoard()}else applyTreeCamera();showRelations(state.selected);
}
function focusTree(id){state.focus=id;state.view='tree';treeKey='';state.search='';$('search').value='';document.querySelectorAll('[data-view]').forEach(x=>x.classList.toggle('active',x.dataset.view==='tree'));$('tree').scrollTo(0,0);update({fit:false});selectPerson(id)}
function resetTree(){state.focus=null;state.moreRoots=false;treeKey='';renderTree()}
function selectPerson(id){state.selected=id;let p=byId.get(id);if(p){let e=pointEvents(p)[0]||p.events.find(e=>e.geo);if(e){state.region=e.geo.dept==='974'?'reunion':'metro';regionManual=true;let [x,y]=project(e.geo.coord,state.region);viewbox=[x-90,y-80,180,160];renderMap()}}renderTree();renderDetails();if(innerWidth<760&&!document.body.classList.contains('tree-mode'))$('detail').scrollIntoView({behavior:'smooth',block:'start'})}
function makeTowns(arr){let groups=new Map();for(let p of arr){for(let e of pointEvents(p)){let g=groups.get(e.geo.id);if(!g){g={...e.geo,ids:new Set(),branches:new Set()};groups.set(g.id,g)}g.ids.add(p.id);p.branches.forEach(b=>g.branches.add(b))}}return [...groups.values()].sort((a,b)=>b.ids.size-a.ids.size)}
function renderTowns(){const t=$('towns');t.replaceChildren();if(state.town){let b=E('button','','Effacer le filtre lieu ×');b.onclick=()=>{state.town=null;state.focus=null;state.moreRoots=false;update({fit:false})};t.append(b)}for(let g of townGroups.slice(0,10)){let b=E('button',state.town===g.id?'active':'',g.town+' · '+g.ids.size);b.onclick=()=>{state.town=state.town===g.id?null:g.id;state.focus=null;state.moreRoots=false;update({fit:false})};t.append(b)}if(!townGroups.length)t.append(E('span','subline','Aucun lieu géocodé pour cette sélection.'))}
function project(c,region=state.region){return [c[0]*100*(region==='reunion'?.91:.69),-c[1]*100]}
function regionGroup(g){return state.region==='reunion'?g.dept==='974':g.coord[1]>0&&g.coord[1]<53&&g.coord[0]>-6&&g.coord[0]<10}
function fitMap(){const pts=townGroups.filter(regionGroup).map(g=>project(g.coord));if(!pts.length){viewbox=state.region==='reunion'?[4950,2000,110,110]:[-400,-5150,1200,1100];return}
 let xs=pts.map(p=>p[0]),ys=pts.map(p=>p[1]),minX=Math.min(...xs),maxX=Math.max(...xs),minY=Math.min(...ys),maxY=Math.max(...ys),w=Math.max(70,maxX-minX+100),h=Math.max(70,maxY-minY+100),ratio=$('map').clientWidth/Math.max(1,$('map').clientHeight)||1.15;if(w/h<ratio)w=h*ratio;else h=w/ratio;viewbox=[(minX+maxX-w)/2,(minY+maxY-h)/2,w,h]}
const groupColor=g=>g.branches.has('maternal')?'#b15c3b':g.branches.has('paternal')?'#1f5f83':'#7a8a8b';
function renderMap(){const svg=$('map');svg.setAttribute('viewBox',viewbox.join(' '));svg.replaceChildren();const pixelScale=viewbox[2]/Math.max(svg.clientWidth,1);const active=townGroups.filter(regionGroup);
 $('metro').classList.toggle('active',state.region==='metro');$('reunion').classList.toggle('active',state.region==='reunion');$('reunion').disabled=!townGroups.some(g=>g.dept==='974');$('mapLabel').textContent=(state.region==='metro'?'Métropole':'La Réunion')+' · '+active.length+' commune'+(active.length===1?'':'s');$('mapHint').textContent=state.town?'Filtre actif : '+(townGroups.find(g=>g.id===state.town)?.town||'commune')+' · recliquer pour effacer':'Cliquer sur un lieu pour filtrer les personnes.';
 for(const d of departments){if(state.region==='reunion'?d.code!=='974':String(d.code).startsWith('97'))continue;const path=d.polygons.map(poly=>poly.map(ring=>ring.map((c,i)=>{const [x,y]=project(c);return (i?'L':'M')+x.toFixed(2)+','+y.toFixed(2)}).join('')+'Z').join('')).join('');svg.append(S('path',{d:path,class:'dept','fill-rule':'evenodd'}));}
 // Draw dense local groups first, then selected and meaningful labels.
 let chosen=state.selected&&byId.get(state.selected);let selectedTowns=new Set(chosen?chosen.events.filter(e=>e.geo).map(e=>e.geo.id):[]);
 for(const g of [...active].reverse()){const [x,y]=project(g.coord),radius=(4+Math.min(11,Math.sqrt(g.ids.size)*1.8))*pixelScale;const marker=S('circle',{cx:x,cy:y,r:radius,fill:groupColor(g),class:'mapmarker',opacity:state.town&&state.town!==g.id?.35:.9,tabindex:0,role:'button','aria-label':g.town+' '+g.ids.size+' personnes'});const title=S('title');title.textContent=g.town+' · '+g.ids.size+' personne(s)';marker.append(title);const click=()=>{if(drag?.moved)return;state.town=state.town===g.id?null:g.id;state.focus=null;state.moreRoots=false;update({fit:false})};marker.addEventListener('click',click);marker.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();click()}});svg.append(marker);if(g.branches.has('maternal')&&g.branches.has('paternal'))svg.append(S('path',{d:'M'+x+' '+(y-radius)+' A'+radius+' '+radius+' 0 0 1 '+x+' '+(y+radius)+' Z',fill:'#1f5f83',opacity:state.town&&state.town!==g.id?.35:.9,'pointer-events':'none'}));if(selectedTowns.has(g.id)||state.town===g.id)svg.append(S('circle',{cx:x,cy:y,r:radius+3*pixelScale,fill:'none',stroke:'#172b35','stroke-width':2,'vector-effect':'non-scaling-stroke','pointer-events':'none'}))}
 let labels=[];for(let g of active){let [x,y]=project(g.coord),important=state.town===g.id||selectedTowns.has(g.id),visible=important||((g.ids.size>=3||viewbox[2]<160)&&labels.length<12);if(!visible||!important&&labels.some(([a,b])=>Math.abs(a-x)<80*pixelScale&&Math.abs(b-y)<19*pixelScale))continue;const txt=S('text',{x:x+9*pixelScale,y:y-9*pixelScale,'font-size':11*pixelScale,class:'maptext'});txt.textContent=g.town;svg.append(txt);labels.push([x,y])}
}
function zoom(f){let [x,y,w,h]=viewbox;let nw=Math.max(8,Math.min(1800,w*f)),nh=h*nw/w;viewbox=[x+(w-nw)/2,y+(h-nh)/2,nw,nh];renderMap()}
function renderDetails(){let wrap=$('detail');wrap.replaceChildren();const p=byId.get(state.selected);wrap.classList.toggle('has-person',!!p);if(!p){let a=E('div');a.append(E('span','eyebrow','03 · FICHE INDIVIDUELLE'),E('h3','','Sélectionne une personne'),E('p','','Les dates, lieux, liens de parenté et sources apparaissent ici.'));wrap.append(a);return}
 let left=E('div'),right=E('div');let close=E('button','close-detail','Fermer');close.onclick=()=>{state.selected=null;renderTree();renderDetails()};left.append(close);left.append(E('span','eyebrow','03 · FICHE INDIVIDUELLE'),E('h3','',p.name),E('p','',fmt(p)+' · '+p.branches.map(branchName).join(' / ')));if(p.caution)left.append(E('p','caution',p.caution));let parents=E('div');parents.append(E('strong','','Parents connus : '));if(!p.parents.length)parents.append(E('span','','non identifiés'));for(const id of p.parents){const par=byId.get(id);if(!par)continue;const b=E('button','linkbutton',par.name);b.onclick=()=>selectPerson(id);parents.append(b)}left.append(parents);let children=E('div');children.append(E('strong','','Enfants dans le dossier : '));const cs=people.filter(c=>c.parents.includes(p.id));if(!cs.length)children.append(E('span','','aucun renseigné'));for(const c of cs){let b=E('button','linkbutton',c.name);b.onclick=()=>selectPerson(c.id);children.append(b)}left.append(children);
 let eventList=E('ul','source-list');for(const e of p.events){let li=E('li','',(labelType[e.type]||e.type)+' · '+(e.year?(e.approx?'vers ':'')+e.year:'date inconnue')+(e.place?' · '+e.place:'')+(!e.geo&&e.place?' (non cartographié)':''));eventList.append(li)}left.append(E('h4','','Événements et lieux'),eventList);
 right.append(E('span','eyebrow','DOCUMENTS DE RÉFÉRENCE'),E('h3','','Sources citées'));let ul=E('ul','source-list');for(const src of p.sources){let li=E('li');if(src.url&&src.url.startsWith('https://')){let a=E('a','',src.title);a.href=src.url;a.target='_blank';a.rel='noreferrer';li.append(a)}else li.textContent=src.title;ul.append(li)}if(!p.sources.length)ul.append(E('li','','Aucune source associée directement à cette fiche.'));right.append(ul);wrap.append(left,right)}
function wire(){const range=(key,el)=>{let v=+el.value;if(!Number.isFinite(v))return;v=Math.min(2026,Math.max(1500,v));if(key==='start')state.start=Math.min(v,state.end);else state.end=Math.max(v,state.start);state.town=null;state.focus=null;state.moreRoots=false;regionManual=false;update()};$('yearStart').oninput=e=>range('start',e.target);$('yearEnd').oninput=e=>range('end',e.target);$('fromNum').onchange=e=>range('start',e.target);$('toNum').onchange=e=>range('end',e.target);
 $('branches').querySelectorAll('button').forEach(b=>b.onclick=()=>{state.branch=b.dataset.branch;state.town=null;state.focus=null;state.moreRoots=false;regionManual=false;$('branches').querySelectorAll('button').forEach(x=>x.classList.toggle('active',x===b));update()});$('undated').onchange=e=>{state.undated=e.target.checked;state.focus=null;state.moreRoots=false;if(state.selected&&!state.undated&&!hasDates(byId.get(state.selected)))state.selected=null;update()};$('search').oninput=e=>{state.search=e.target.value;state.focus=null;state.town=null;state.moreRoots=false;update()};document.querySelectorAll('[data-view]').forEach(b=>b.onclick=()=>{state.view=b.dataset.view;document.querySelectorAll('[data-view]').forEach(x=>x.classList.toggle('active',x===b));renderTree()});$('homeTree').onclick=()=>{state.search='';$('search').value='';state.focus=null;state.moreRoots=false;state.view='tree';state.treeDepth=3;$('depth').value='3';treeKey='';document.querySelectorAll('[data-view]').forEach(x=>x.classList.toggle('active',x.dataset.view==='tree'));update({fit:false})};$('depth').onchange=e=>{state.treeDepth=+e.target.value;treeKey='';renderTree()};$('allTree').onclick=()=>{state.treeDepth=maxDepth;$('depth').value=String(maxDepth);state.focus=null;state.search='';$('search').value='';state.view='tree';treeKey='';document.querySelectorAll('[data-view]').forEach(x=>x.classList.toggle('active',x.dataset.view==='tree'));update({fit:false})};$('fulltree').onclick=()=>{let b=$('fulltree'),v=treeViewport(),oldW=v.clientWidth,oldH=v.clientHeight,full=document.querySelector('.workspace').classList.toggle('treewide');document.body.classList.toggle('tree-mode',full);treeCamera.x+=(v.clientWidth-oldW)/2;treeCamera.y+=(v.clientHeight-oldH)/2;b.textContent=full?'Afficher la carte':'Agrandir l’arbre';b.setAttribute('aria-pressed',String(full));fitMap();renderMap();applyTreeCamera()};wireTreeBoard();$('clearRelation').onclick=clearRelations;document.addEventListener('keydown',e=>{if(e.key==='Escape'&&document.body.classList.contains('tree-mode'))$('fulltree').click()});$('reset').onclick=()=>{state.start=1500;state.end=2026;state.branch='all';state.undated=true;state.search='';state.town=null;state.selected=null;treeKey='';state.focus=null;state.moreRoots=false;regionManual=false;opened.clear();collapsed.clear();$('search').value='';$('undated').checked=true;$('branches').querySelectorAll('button').forEach(b=>b.classList.toggle('active',b.dataset.branch==='all'));update()};
 $('fit').onclick=()=>{fitMap();renderMap()};$('plus').onclick=()=>zoom(.75);$('minus').onclick=()=>zoom(1.33);$('metro').onclick=()=>{state.region='metro';regionManual=true;fitMap();renderMap()};$('reunion').onclick=()=>{state.region='reunion';regionManual=true;fitMap();renderMap()};const svg=$('map');svg.addEventListener('wheel',e=>{e.preventDefault();zoom(e.deltaY>0?1.12:.89)},{passive:false});svg.addEventListener('pointerdown',e=>{if(e.target.classList.contains('mapmarker'))return;drag={x:e.clientX,y:e.clientY,view:[...viewbox],moved:false};svg.setPointerCapture(e.pointerId)});svg.addEventListener('pointermove',e=>{if(!drag)return;let dx=e.clientX-drag.x,dy=e.clientY-drag.y;drag.moved=Math.hypot(dx,dy)>2;const scale=drag.view[2]/Math.max(svg.clientWidth,1);viewbox=[drag.view[0]-dx*scale,drag.view[1]-dy*scale,drag.view[2],drag.view[3]];renderMap()});svg.addEventListener('pointerup',()=>{drag=null});svg.addEventListener('pointercancel',()=>{drag=null});window.addEventListener('resize',()=>{fitMap();renderMap();fitTreeBoard()})}
Promise.all([fetch('data.json').then(r=>r.json()),fetch('map.json').then(r=>r.json())]).then(([d,m])=>{data=d;people=d.people;byId=new Map(people.map(p=>[p.id,p]));departments=m;maxDepth=Math.max(3,...people.map(p=>p.depth??0));for(let n=2;n<=maxDepth;n++){let opt=E('option','',n===maxDepth?'Toutes ('+(n+1)+')':String(n+1));opt.value=n;$('depth').append(opt)}for(let n=0;n<=maxDepth;n++){let opt=E('option','','Génération '+(n+1)+(n===maxDepth?' · la plus ancienne':''));opt.value=n;$('jumpGen').append(opt)}$('depth').value=String(state.treeDepth);$('version').textContent=data.count+' fiches · édition actuelle';wire();update()}).catch(e=>{console.error(e);$('tree').append(E('div','empty','Impossible de charger les données. Réessaie en actualisant la page.'))});
