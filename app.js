'use strict';
document.documentElement.classList.add('js');
const $=(s,r=document)=>r.querySelector(s), $$=(s,r=document)=>Array.from(r.querySelectorAll(s));
const el=(tag,cls,txt)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(txt!==undefined)n.textContent=txt;return n};
const NS='http://www.w3.org/2000/svg';
const svg=(tag,a={},txt)=>{const n=document.createElementNS(NS,tag);for(const [k,v] of Object.entries(a))n.setAttribute(k,String(v));if(txt!==undefined)n.textContent=txt;return n};
const BLUE='#1f5f83',RUST='#b15c3b',INK='#24352d',PAPER='#f8f5ed',MUTED='#64756b',BC={paternal:BLUE,maternal:RUST};
const branchNames={paternal:'Paternelle',maternal:'Maternelle'};
const reduce=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
let D,M,period=0,branch='both',uid=0;
function mapProjection(ext,w,h,pad=20){
 const [x0,x1,y0,y1]=ext,cf=Math.cos((y0+y1)/2*Math.PI/180),s=Math.min((w-2*pad)/((x1-x0)*cf),(h-2*pad)/(y1-y0));
 return {pt:([x,y])=>[(w-(x1-x0)*cf*s)/2+(x-x0)*cf*s,(h-(y1-y0)*s)/2+(y1-y)*s],inside:([x,y])=>x>=x0&&x<=x1&&y>=y0&&y<=y1,scale:s};
}
function ringPath(r,proj){return r&&r.length?'M'+r.map(p=>proj.pt(p).map(v=>v.toFixed(1)).join(',')).join('L')+'Z':''}
function viewMap(container,ext,{highlight=[],island=false,w=600,h=460,labels=true,pad=20}={}){
 container.replaceChildren();let g=svg('svg',{viewBox:'0 0 '+w+' '+h,role:'img','aria-label':container.getAttribute('aria-label')||'Carte des lieux familiaux'});container.appendChild(g);
 let proj=mapProjection(ext,w,h,pad),clip='clip-'+(++uid),defs=svg('defs');defs.append(svg('clipPath',{id:clip}));defs.lastChild.append(svg('rect',{x:0,y:0,width:w,height:h}));g.append(defs);
 let land=svg('g',{'clip-path':'url(#'+clip+')'});
 if(island){
  for(const f of D.reunion.features){let p=f.geometry.type==='MultiPolygon'?f.geometry.coordinates:[f.geometry.coordinates];for(const a of p)land.append(svg('path',{d:ringPath(a[0],proj),fill:f.properties.code==='97408'?'#e1b999':'#e5e8de',stroke:'#c7cfc2','stroke-width':.85}));}
 }else{
  for(const dep of M){for(const poly of dep.polygons){if(!poly[0]||!poly[0].length)continue;const a=poly[0];let minX=Infinity,maxX=-Infinity,minY=Infinity,maxY=-Infinity;for(const [x,y] of a){minX=Math.min(minX,x);maxX=Math.max(maxX,x);minY=Math.min(minY,y);maxY=Math.max(maxY,y)}if(maxX<ext[0]||minX>ext[1]||maxY<ext[2]||minY>ext[3])continue;land.append(svg('path',{d:ringPath(a,proj),fill:highlight.includes(dep.code)?'#e5e8de':'#f5f3e9',stroke:'#cbd2c6','stroke-width':.75}));}}
 }
 g.append(land);
 // neutral scale, north indication, and transparent map background
 const north=svg('g',{stroke:MUTED,'stroke-width':1.2});north.append(svg('path',{d:'M24 37V18M20 24L24 18 28 24',fill:'none'}));g.append(north);g.append(svg('text',{x:10,y:15,fill:MUTED,'font-size':11,'font-family':'Jost'},'N'));
 const km=island?10:ext[1]-ext[0]>7?100:ext[1]-ext[0]>3?50:20,scale=km/111.2*proj.scale;g.append(svg('path',{d:'M14 '+(h-14)+'v-4h'+scale+'v4',fill:'none',stroke:MUTED,'stroke-width':1}));g.append(svg('text',{x:14,y:h-22,fill:MUTED,'font-size':10,'font-family':'Jost'},km+' km'));
 return {g,proj,defs,w,h};
}
function mapLabel(g,x,y,txt,{size=15,color=MUTED,anchor='start'}={}){g.append(svg('text',{x,y,fill:color,'font-size':size,'font-family':'Jost','font-weight':700,'text-anchor':anchor,stroke:PAPER,'stroke-width':3,'paint-order':'stroke', 'stroke-linejoin':'round'},txt))}
function heroMap(){
 let {g,proj}=viewMap($('#heroMap'),[2.0,6.1,45.2,49.05],{highlight:['71'],w:600,h:530,pad:18});
 for(const b of Object.keys(BC)){for(const [id,n] of D.all[b].births){const q=D.geo[id];if(!proj.inside(q.coord))continue;const [x,y]=proj.pt(q.coord);g.append(svg('circle',{cx:x,cy:y,r:2.1+Math.min(Math.sqrt(n),4)*1.3,fill:BC[b],stroke:PAPER,'stroke-width':.7,class:'birth map-point',style:'animation-delay:'+(Math.min(n,5)*.045)+'s'}));}}
 for(const [town,dx,dy] of [['Le Creusot',12,-10],['Lainsecq',-10,-9],['Saint-Martin-des-Olmes',9,9]]){const q=D.geo[D.town[town]];if(q&&proj.inside(q.coord)){let [x,y]=proj.pt(q.coord);mapLabel(g,x+dx,y+dy,town,{size:15,anchor:dx<0?'end':'start',color:INK})}}
}
const periodCopy=[
 {title:'Les racines rurales',desc:'Les sources anciennes dessinent les premières implantations. Beaucoup de lieux restent incertains.',p:'Vallée de la Dheune, autour de Thurey et quelques racines auvergnates proposées.',m:'Puisaye, Lainsecq et Thury ; quelques foyers dans le sud de la Bourgogne.'},
 {title:'Des familles de villages',desc:'Les implantations se densifient à l’échelle des bourgs et de leurs communes voisines.',p:'Le Breuil, Saint-Julien-sur-Dheune, Volesvres et le Brionnais.',m:'Mâconnais, Bresse, Puisaye et Nivernais ; un réseau de villages anciens.'},
 {title:'Vers les bassins industriels',desc:'L’agriculture reste centrale pendant que se développent les bourgs et les activités de transport et de production.',p:'La Dheune, la Bresse et le Chalonnais se relient au fil des générations.',m:'Autun, Tournus, les foyers du Mâconnais ; des liens se dessinent vers Le Creusot.'},
 {title:'Convergence autour du Creusot',desc:'Les familles se retrouvent davantage autour du bassin creusotin. Les trajectoires s’étendent parfois plus loin.',p:'Le Creusot, Chalon et le Jura apparaissent dans les parcours proposés.',m:'Le Creusot, Montcenis ; la naissance à La Réunion de Laurent Jules Mortier constitue une trace exceptionnelle.'}
];
function initPeriods(){
 const tabs=$('#periodTabs'),steps=$('#periodSteps');
 D.periods.forEach((v,i)=>{
  const lab=v.start+'–'+v.end,b=el('button',i===0?'active':'',lab);b.type='button';b.dataset.period=i;b.setAttribute('aria-pressed',i===0?'true':'false');b.addEventListener('click',()=>selectPeriod(i,true));tabs.append(b);
  const a=el('article','step'+(i===0?' active':''));a.id='epoque-'+i;a.dataset.period=i;
  a.append(el('div','step-date',lab),el('h3','',periodCopy[i].title),el('p','',periodCopy[i].desc));
  let stats=el('div','mini-stats');
  for(const b of Object.keys(BC)){const group=el('div',b==='paternal'?'p-text':'m-text');group.append(el('strong','',v.branches[b].total+' naissances'),el('small','',branchNames[b]+' · '+v.branches[b].links+' liens'));stats.append(group);}
  a.append(stats);
  for(const b of Object.keys(BC)){let z=el('p','branch-text '+(b==='maternal'?'m':''));z.append(el('b','',branchNames[b]),document.createTextNode(periodCopy[i][b==='paternal'?'p':'m']));a.append(z)}
  steps.append(a);
 });
 for(const b of $$('[data-branch]')) b.addEventListener('click',()=>{branch=b.dataset.branch;$$('[data-branch]').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));renderTimeline()});
 selectPeriod(0,false);
}
function selectPeriod(i,scroll){
 if(!D.periods[i])return;
 let changed=i!==period;period=i;const v=D.periods[i];$('#stageDate').textContent=v.start+'–'+v.end;
 $$('#periodTabs button').forEach((b,j)=>{b.classList.toggle('active',j===i);b.setAttribute('aria-pressed',String(j===i))});
 $$('.step').forEach((x,j)=>x.classList.toggle('active',j===i));
 if(changed||!$('#timeMap svg'))renderTimeline();
 if(scroll){let step=$('#epoque-'+i),offset=innerWidth<=850&&innerHeight>600?$('#timeMap').closest('.map-stage').getBoundingClientRect().height+72:85;lastManual=Date.now();window.scrollTo({top:window.scrollY+step.getBoundingClientRect().top-offset,behavior:'instant'});}
}
let lastManual=0;
function renderTimeline(){
 const v=D.periods[period],ext=[1.5,6.45,45.2,49.05],{g,proj,defs}=viewMap($('#timeMap'),ext,{highlight:['71'],w:620,h:440,pad:14});
 $('#mapTip').textContent='Touchez un point pour afficher la commune et ses naissances.';
 const active=branch==='both'?Object.keys(BC):[branch];let layer=[];
 const arrows={};
 for(const b of active){
  const mid='arr-'+uid+'-'+b;arrows[b]=mid;
  const marker=svg('marker',{id:mid,viewBox:'0 0 10 10',refX:9,refY:5,markerWidth:5,markerHeight:5,orient:'auto-start-reverse'});marker.append(svg('path',{d:'M0 0L10 5 0 10z',fill:BC[b]}));defs.append(marker);
  let group=v.branches[b],birthmap=new Map(group.births);let origin=new Set();
  for(const [a,z,n] of group.flows){if(!D.geo[a]||!D.geo[z])continue;const A=D.geo[a],Z=D.geo[z];if(!proj.inside(A.coord)||!proj.inside(Z.coord))continue;if(!birthmap.has(a))origin.add(a);
   let [x,y]=proj.pt(A.coord),[u,w]=proj.pt(Z.coord),dx=u-x,dy=w-y,dist=Math.hypot(dx,dy);if(dist<3)continue;
   let frac=Math.min(6,dist/4)/dist;let start=[x+dx*frac,y+dy*frac],end=[u-dx*frac,w-dy*frac];let curve=Math.min(12,dist*.15);let mx=(x+u)/2-dy/dist*curve,my=(y+w)/2+dx/dist*curve;
   layer.push(svg('path',{d:'M'+start.join(',')+'Q'+[mx,my,end[0],end[1]].join(','),stroke:BC[b],'stroke-width':Math.min(3,.8+n*.48), opacity:.57,'marker-end':'url(#'+mid+')',class:'map-flow','pointer-events':'none'}));
  }
  for(const id of origin)layer.push(makePoint(D.geo[id],proj,b,0,true));
 }
 g.append(...layer);
 for(const b of active)for(const [id,n] of v.branches[b].births){let q=D.geo[id];if(q&&proj.inside(q.coord))g.append(makePoint(q,proj,b,n,false))}
 let combined={};
 for(const b of active)for(const [id,n] of v.branches[b].births){combined[id]=(combined[id]||0)+n}
 let labelled=[];
 for(const [id,n] of Object.entries(combined).sort((a,b)=>b[1]-a[1])){
  let q=D.geo[id];if(!proj.inside(q.coord))continue;let [x,y]=proj.pt(q.coord);
  if(labelled.some(([xx,yy])=>Math.abs(x-xx)<82&&Math.abs(y-yy)<32))continue;
  mapLabel(g,x+8,y-7,q.town,{size:16,color:INK});labelled.push([x,y]);if(labelled.length>=6)break;
 }
 // contextual labels are subdued and kept separate from point interactions.
 for(const [co,label] of [[[3.5,48.1],'YONNE'],[[3.2,47.0],'NIÈVRE'],[[4.8,46.26],'SAÔNE-ET-LOIRE'],[[3.2,45.5],'PUY-DE-DÔME']]){let [x,y]=proj.pt(co);mapLabel(g,x,y,label,{size:10,color:'#92998c',anchor:'middle'})}
}
function makePoint(q,proj,b,n,origin){
 const [x,y]=proj.pt(q.coord);let group=svg('g',{class:'map-point','role':'button',tabindex:'0','aria-label':q.town+', '+branchNames[b]+(origin?', lieu de naissance antérieur':', '+n+' naissance'+(n>1?'s':''))});
 group.append(svg('circle',{cx:x,cy:y,r:origin?4.7:3+Math.min(Math.sqrt(n),4)*1.8,fill:origin?PAPER:BC[b],stroke:origin?BC[b]:PAPER,'stroke-width':origin?1.7:1,class:origin?'':'birth'}));
 group.append(svg('circle',{cx:x,cy:y,r:12,fill:'transparent'}));group.append(svg('title',{},q.town+' — '+(origin?'origine antérieure':n+' naissance(s)')));
 const show=()=>{let msg=q.town+' · '+branchNames[b]+' : '+(origin?'origine d’un parent né avant cette période':n+' naissance'+(n>1?'s':'')+' dans la période');$('#mapTip').textContent=msg;};
 group.addEventListener('click',show);group.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();show()}});return group;
}
function initOrigins(){
 const deptNames={'71':'Saône-et-Loire','63':'Puy-de-Dôme','39':'Jura','89':'Yonne','58':'Nièvre','75':'Paris','18':'Cher','21':'Côte-d’Or','974':'La Réunion'};
 for(const b of Object.keys(BC)){let totals={};let data=D.all[b];for(const [id,n] of data.births){let dep=D.geo[id].dept;totals[dep]=(totals[dep]||0)+n}
  let dest=$(b==='paternal'?'#originP':'#originM');for(const [d,n] of Object.entries(totals).sort((a,b)=>b[1]-a[1]).slice(0,5)){let a=el('div','origin-row'),l=el('div','origin-label');l.append(el('span','',deptNames[d]||d),el('b','',n+'/'+data.total));let track=el('div','origin-track'),bar=el('i');bar.style.setProperty('--w',100*n/data.total+'%');track.append(bar);a.append(l,track);dest.append(a);}
 }
}
function initStories(){
 for(const [,title,stories] of D.stories)for(const [year,name,tag,context,meaning,source] of stories){
  const a=el('article','story-card '+(tag.includes('MATERNELLE')?'m':'p'));
  const head=el('header','story-header');head.append(el('div','story-year',year),el('h3','',name),el('p','tag',tag));
  const first=el('section','story-face story-context'),second=el('section','story-face story-meaning');
  first.append(el('h4','story-face-label','Le fait historique'),el('p','',context));
  second.append(el('h4','story-face-label','Ce que cela raconte'),el('p','',meaning));
  a.append(head,first,second,el('p','source-text',source));$('#storyCards').append(a);
 }
}
function initJobs(){
 $('#jobPeriod').addEventListener('change',renderJobs);renderJobs();renderJobEvolution();
}
function renderJobs(){
 const val=$('#jobPeriod').value,pick=(b)=>val==='all'?D.jobs[b].all:D.jobs[b].periods[Number(val)],a=pick('paternal'),b=pick('maternal');
 $('#jobCohort').textContent=val==='all'?'Toutes les dates connues et non datées':D.periods[Number(val)].start+'–'+D.periods[Number(val)].end+' · année de naissance';
 $('#jobP').textContent='Paternelle · '+a.n+' pers.';$('#jobM').textContent='Maternelle · '+b.n+' pers.';
 let chart=$('#jobChart');chart.replaceChildren();
 D.jobLabels.forEach((lab,i)=>{let r=el('div','job-row');for(const [v,cls] of [[a,'p'],[b,'m']]){let side=el('div','side-bar '+cls),num=el('b','',v.counts[i]),track=el('div','track'),bar=el('i');bar.style.setProperty('--w',(100*v.counts[i]/Math.max(1,v.n))+'%');track.append(bar);if(cls==='p'){side.append(num,track);r.append(side,el('div','label',lab));}else{side.append(track,num);r.append(side)}}chart.append(r)});
}
function renderJobEvolution(){
 const wrap=$('#jobEvolution');
 for(const branch of ['paternal','maternal']){
  const data=D.jobs[branch], panel=el('article','evolution-panel '+(branch==='paternal'?'p':'m'));
  const title=el('h4','evolution-title',branch==='paternal'?'Paternelle · Clavière et Volot':'Maternelle · Girault et Mortier');
  const table=el('table','evolution-table');table.setAttribute('aria-label',title.textContent+' — métiers par période de naissance');
  const thead=el('thead'),header=el('tr'),first=el('th','','Métier');first.scope='col';header.append(first);
  D.periods.forEach((p,i)=>{const h=el('th');h.scope='col';h.append(el('span','date-start',String(p.start)+'–'),el('span','date-end',String(p.end)),el('small','',data.periods[i].n+' pers.'));header.append(h)});
  thead.append(header);table.append(thead);const body=el('tbody');
  D.jobLabels.forEach((label,i)=>{let r=el('tr'),h=el('th','',label);h.scope='row';r.append(h);data.periods.forEach(p=>{const n=p.counts[i],ratio=n/Math.max(1,p.n),td=el('td',n?'evolution-count':'evolution-zero',String(n));if(n)td.style.setProperty('--intensity',Math.round(11+ratio*41)+'%');td.title=n+' personne(s) sur '+p.n;td.setAttribute('aria-label',n+' personnes sur '+p.n);r.append(td)});body.append(r)});
  table.append(body);
  const missing=el('p','note',data.undated+' personnes avec métier ou statut, sans année de naissance, hors tableau.');
  panel.append(title,table,missing);wrap.append(panel);
 }
}
const annexMeta=[
 {id:'region-bourgogne',date:'1650–1931',title:'Bourgogne méridionale',intro:'Des campagnes agricoles aux vallées industrielles : économie, paysages et organisation du territoire.',ext:[3.60,5.50,46.13,47.26],hl:['71','21'],births:true,lo:1650,hi:1931,points:[['Le Creusot','Le Creusot'],['Autun','Autun'],['Tournus','Tournus'],['Simard','Bresse'],['Volesvres','Charolais']],offsets:[[-24,-27],[-30,-20],[23,28],[22,-23],[-22,25]]},
 {id:'region-puisaye',date:'1585–1890',title:'Puisaye, Nivernais et Auvergne',intro:'Bocages, bois, seigneuries et moulins : des économies organisées autour des ressources naturelles.',ext:[2.25,4.90,45.30,47.90],hl:['89','58','63','21','71'],births:true,lo:1585,hi:1890,points:[['Lainsecq','Puisaye'],["Corvol-l'Orgueilleux",'Nivernais'],['Ménessaire','Morvan'],['Saint-Martin-des-Olmes','Livradois']],offsets:[[-35,-16],[-24,26],[24,-25],[23,-7]]},
 {id:'region-france',date:'1779–1984',title:'Paris, Jura et Hérault',intro:'Trois territoires à trois époques : la capitale révolutionnaire, le Jura artisanal et le littoral méditerranéen.',ext:[-5.15,9.8,41.25,51.25],hl:['75','39','34','71'],points:[['Paris','Paris'],['Meussia','Meussia'],['Pézenas','Hérault']],offsets:[[-30,-18],[25,-6],[24,18]]},
 {id:'region-reunion',date:'1810–1886',title:'La Réunion',intro:'Une colonie sucrière en transformation : abolition, nouveaux travailleurs, chemin de fer et port.',ext:[55.14,55.91,-21.45,-20.82],island:true,points:[['La Possession','La Possession',2]],offsets:[[-28,-40]]}
];
let annexActive=-1;
function initAnnex(){
 annexMeta.forEach((m,i)=>{
  renderAnnex(m,i);
  $('#annexProgress').append(el('i',''));
 });
 setAnnex(0);
 if('ResizeObserver' in window)new ResizeObserver(()=>{let stage=$('#annexStage');$('#annexRegions').style.setProperty('--stage-h',stage.offsetHeight+'px');onScroll()}).observe($('#annexStage'));
}
function setAnnex(i){
 if(i===annexActive)return;
 annexActive=i;const m=annexMeta[i],track=$('#annexTrack');
 track.style.transform='translate3d(0,'+(-100*i)+'%,0)';
 $('#annexStageTitle').textContent=m.title;
 $('#annexStageDate').textContent=m.date;
 $('#annexCount').textContent=(i+1)+' / '+annexMeta.length;
 const l=$('#annexStageLegend');l.replaceChildren();
 if(m.births){for(const [cl,label] of [['paternal','Paternelle'],['maternal','Maternelle']]){const span=el('span');span.append(el('i','swatch '+cl),document.createTextNode(label));l.append(span)}}
 const caption=el('span','map-context',m.births?'Naissances et repères historiques':m.island?'Commune de La Possession':'Territoires historiques');l.append(caption);
 $$('.annex-progress i').forEach((el,j)=>el.classList.toggle('active',j===i));
 $$('.annex-slide').forEach((x,j)=>{x.setAttribute('aria-hidden',String(j!==i));x.inert=j!==i;});
 $$('.annex-step').forEach((x,j)=>x.classList.toggle('is-current',i===j));
}
function updateAnnexScroll(){
 const journey=$('#annexRegions'),stage=$('#annexStage');
 if(!journey||!stage||!$('.annex-step'))return;
 const r=journey.getBoundingClientRect();if(r.top>innerHeight||r.bottom<0)return;
 const compact=innerWidth<=850;
 const ref=compact?Math.min(innerHeight-24,stage.getBoundingClientRect().bottom+55):innerHeight*.44;
 let sel=0;const steps=$$('.annex-step');
 for(let i=0;i<steps.length;i++){if(steps[i].getBoundingClientRect().top<=ref)sel=i;else break}
 setAnnex(sel);
}
function renderAnnex(m,i){
 const panel=el('section','annex-step');panel.id=m.id;panel.setAttribute('aria-labelledby',m.id+'-title');
 const heading=el('div','annex-heading reveal'),title=el('h3','',m.title);title.id=m.id+'-title';
 heading.append(el('div','section-date',m.date),title,el('p','',m.intro));
 const slide=el('div','annex-slide'),map=el('div','map-surface annex-map');map.setAttribute('aria-label','Carte de la région : '+m.title);
 slide.append(map);$('#annexTrack').append(slide);
 const legend=el('p','annex-context-copy',m.births?'Les points indiquent les naissances ou baptêmes. Les repères numérotés renvoient aux lieux décrits.':m.island?'La Possession est représentée avec ses limites communales actuelles.':'Les repères situent les lieux évoqués dans leur contexte géographique.');
 const cards=el('div','annex-cards');
 D.annex[i].forEach(([date,title,body],j)=>{let a=el('article','annex-card reveal');a.id=m.id+'-card-'+j;let head=el('div','annex-card-top');head.append(el('span','annex-index',String(j+1)),el('span','year',date));a.append(head,el('h4','',title),el('p','',body));cards.append(a)});
 panel.append(heading,cards,legend);$('#annexNarrative').append(panel);
 let {g,proj}=viewMap(map,m.ext,{highlight:m.hl||[],island:m.island,w:620,h:510,pad:22});
 if(m.births){for(const b of Object.keys(BC)){let counts=Object.fromEntries(D.annexBirths[i][b].births);for(const [id,n] of Object.entries(counts)){let q=D.geo[id];if(proj.inside(q.coord)){let [x,y]=proj.pt(q.coord);g.append(svg('circle',{cx:x,cy:y,r:2+Math.min(Math.sqrt(n),4)*1.1,fill:BC[b],stroke:PAPER,'stroke-width':.65}));}}}}
 if(m.island){for(const [name,co] of [['Saint-Denis',[55.45,-20.88]],['Saint-Benoît',[55.71,-21.035]],['Saint-Paul',[55.27,-21.01]],['Saint-Pierre',[55.48,-21.34]]]){let [x,y]=proj.pt(co);g.append(svg('circle',{cx:x,cy:y,r:3.3,fill:MUTED}));mapLabel(g,x+(name==='Saint-Paul'?-6:6),y-6,name,{size:15,anchor:name==='Saint-Paul'?'end':'start'})}}
 m.points.forEach(([town,label,idx],j)=>{
  let q=D.geo[D.town[town]];if(!q)return;let [x,y]=proj.pt(q.coord),[dx,dy]=m.offsets[j],X=x+dx,Y=y+dy,cardidx=idx??j,cl=i===2?(j===0?RUST:BLUE):i===3?RUST:INK;
  let a=svg('g',{class:'map-marker',tabindex:'0',role:'button','aria-label':'Lire le contexte de '+label});
  a.append(svg('path',{d:'M'+[x,y].join(',')+'L'+[X,Y].join(','),stroke:cl,'stroke-width':1.2,fill:'none'}),svg('circle',{cx:x,cy:y,r:5,fill:PAPER,stroke:cl,'stroke-width':1.4}),svg('circle',{cx:X,cy:Y,r:13,fill:cl}),svg('text',{x:X,y:Y+5,'text-anchor':'middle',fill:PAPER,'font-size':15,'font-family':'Jost','font-weight':700},String(cardidx+1)));
  mapLabel(a,X+(dx<0?-17:17),Y+5,label,{size:16,color:cl,anchor:dx<0?'end':'start'});g.append(a);
  const choose=()=>{$$('.annex-card',cards).forEach((z,k)=>z.classList.toggle('focused',k===cardidx));const z=$('#'+m.id+'-card-'+cardidx);if(z){z.classList.add('visible');const inset=innerWidth<=850?$('#annexStage').getBoundingClientRect().bottom+14:100;const b=z.getBoundingClientRect();if(b.top<inset||b.bottom>innerHeight-30)window.scrollTo({top:window.scrollY+b.top-inset,behavior:reduce()?'instant':'smooth'});}};a.addEventListener('click',choose);a.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();choose()}});
 });
}
function initReveal(){
 if(!('IntersectionObserver' in window)||reduce()){ $$('.reveal').forEach(x=>x.classList.add('visible'));return; }
 const obs=new IntersectionObserver(entries=>{for(const e of entries)if(e.isIntersecting){e.target.classList.add('visible');obs.unobserve(e.target);for(const n of $$('[data-counter]',e.target)){let target=Number(n.dataset.counter),t=performance.now();function frame(st){let f=Math.min(1,(st-t)/650);n.textContent=Math.round(target*(1-Math.pow(1-f,3)));if(f<1)requestAnimationFrame(frame)}requestAnimationFrame(frame);}}},{threshold:.07});
 $$('.reveal').forEach(x=>obs.observe(x));
}
function initMenu(){
 let d=$('#chapters');$('#menuButton').addEventListener('click',()=>{if(d.showModal)d.showModal();else d.setAttribute('open','')});$('.close',d).addEventListener('click',()=>d.close());for(const a of $$('nav a',d))a.addEventListener('click',()=>d.close());d.addEventListener('click',e=>{if(e.target===d)d.close()});
}
let scrollQueued=false;
function onScroll(){
 if(scrollQueued)return;scrollQueued=true;requestAnimationFrame(()=>{
  scrollQueued=false;let max=document.documentElement.scrollHeight-innerHeight;$('#progressBar').style.width=(max>0?Math.min(100,100*scrollY/max):0)+'%';
  if(!D)return;updateAnnexScroll();if(Date.now()-lastManual<800)return;let sc=$('.scrolly'),bounds=sc.getBoundingClientRect();
  if(bounds.bottom<100||bounds.top>innerHeight-100)return;
  let stage=$('.map-stage'),ref=innerWidth<=850&&innerHeight>600?Math.min(innerHeight-25,stage.getBoundingClientRect().bottom+75):innerHeight*.46;
  let nearest=period,mind=Infinity;for(const x of $$('.step')){let r=x.getBoundingClientRect();let distance=ref<r.top?r.top-ref:ref>r.bottom?ref-r.bottom:0;if(distance<mind){mind=distance;nearest=Number(x.dataset.period)}}if(nearest!==period)selectPeriod(nearest,false);
 });
}
async function boot(){
 initMenu();window.addEventListener('scroll',onScroll,{passive:true});window.addEventListener('resize',onScroll,{passive:true});
 try {
  [D,M]=await Promise.all([fetch('data.json').then(r=>{if(!r.ok)throw Error('données indisponibles');return r.json()}),fetch('map.json').then(r=>{if(!r.ok)throw Error('carte indisponible');return r.json()})]);
  heroMap();initOrigins();initPeriods();initStories();initJobs();initAnnex();initReveal();const deep=document.getElementById(location.hash.slice(1));if(deep){if(deep.classList.contains('annex-step'))setAnnex(annexMeta.findIndex(m=>m.id===deep.id));requestAnimationFrame(()=>{deep.scrollIntoView({behavior:'instant',block:'start'});onScroll();});}onScroll();
 }catch(e){console.error(e);document.documentElement.classList.remove('js');let b=el('p','note','Les cartes interactives n’ont pas pu être chargées. Le PDF reste disponible.');$('#accueil').append(b);}
}
boot();
