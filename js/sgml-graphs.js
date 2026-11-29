/*
 * SGML graphs: <graph>, <chart> and <diagram>.
 *
 * Like terminals, these bodies are opaque: they are cut out of the source
 * BEFORE <js>, Markdown and the SGML parsers run (so "#ff0" and "->" are never
 * reinterpreted) and replaced by an empty slot. setupGraphs() fills each slot.
 *
 *   <graph title:"..." height:360 interactive:true>
 *     <linegraph> crt 0 0 to 10 5 col #f00 line broken </linegraph>
 *     <fngraph>   fn sin(x) col #00f                   </fngraph>
 *     <scatter>   pt 1 2 label A                       </scatter>
 *   </graph>                  -> pannable + pinch-zoomable plane
 *
 *   <chart type:"bar" title:"...">  Label 12 col #f00 ... </chart>
 *   <diagram> <difference1/> <similarities/> <difference2/> | <flow> | <timeline> </diagram>
 */
(function(){
	'use strict';

	const TAGS=['graph','chart','diagram'];
	const PALETTE=['#2f6df6','#e8590c','#2f9e44','#9c36b5','#f59f00','#0c8599','#e03131','#5c7cfa'];
	const HEX=/^#(?:[0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/i;
	const NUM='[-+]?(?:\\d+\\.?\\d*|\\.\\d+)(?:e[-+]?\\d+)?';

	const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
	const fmt=v=>{const a=Math.abs(v);if(a!==0&&(a>=1e6||a<1e-4))return v.toExponential(1);return String(+v.toPrecision(10));};

	function store(){window.__sgmlGraphBlocks=window.__sgmlGraphBlocks||[];return window.__sgmlGraphBlocks;}

	/* ---------------- attribute + child parsing ---------------- */

	function parseAttrs(open){
		const attrs={};
		const body=String(open||'').replace(/^<\s*[\w-]+/,'').replace(/\/?\s*>$/,'');
		const re=/([A-Za-z][\w-]*)\s*(?:[:=]\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+)))?/g;
		let m;
		while((m=re.exec(body))){
			const v=m[2]!==undefined?m[2]:m[3]!==undefined?m[3]:m[4]!==undefined?m[4]:true;
			attrs[m[1].toLowerCase()]=v;
		}
		return attrs;
	}

	// Lenient child splitter: <a>..</a>, or <a> ... <b> with the closing tag missing.
	function splitChildren(content){
		const kids=[],re=/<(\/?)([a-z][\w-]*)((?:"[^"]*"|'[^']*'|[^>])*)>/gi;
		let cur=null,last=0,m,loose='';
		const end=(at)=>{if(cur){cur.body=content.slice(cur.from,at);kids.push(cur);cur=null;}else loose+=content.slice(last,at);};
		while((m=re.exec(content))){
			if(m[1]){ if(cur&&cur.name===m[2].toLowerCase()){end(m.index);last=re.lastIndex;} continue; }
			end(m.index);
			cur={name:m[2].toLowerCase(),attrs:parseAttrs(m[0]),from:re.lastIndex};
			last=re.lastIndex;
			if(/\/\s*>$/.test(m[0])){cur.body='';kids.push(cur);cur=null;}
		}
		end(content.length);
		return{kids,loose:loose.trim()};
	}

	/* ---------------- source extraction ---------------- */

	function extractGraphs(source){
		source=String(source||'');
		if(!/<(?:graph|chart|diagram)[\s>]/i.test(source))return source;
		const re=/~~~[\s\S]*?(?:~~~|$)|```[\s\S]*?```|`[^`\n]*`|<(graph|chart|diagram)(?=[\s/>])/gi;
		let out='',cursor=0,m;
		while((m=re.exec(source))){
			if(!m[1])continue;
			if(source[m.index-1]==='\\')continue;
			const name=m[1].toLowerCase();
			let q='',i=re.lastIndex,openEnd=-1;
			for(;i<source.length;i++){const c=source[i];if(q){if(c===q)q='';continue;}if(c==='"'||c==="'"){q=c;continue;}if(c==='>'){openEnd=i+1;break;}}
			if(openEnd<0)continue;
			const open=source.slice(m.index,openEnd);
			let end=openEnd,content='';
			if(!/\/\s*>$/.test(open)){
				const close=new RegExp('</'+name+'\\s*>','i');
				const rest=source.slice(openEnd),cm=close.exec(rest);
				if(!cm)continue;
				content=rest.slice(0,cm.index);end=openEnd+cm.index+cm[0].length;
			}
			const list=store(),index=list.length;
			list.push({index,kind:name,attrs:parseAttrs(open),content});
			out+=source.slice(cursor,m.index)+'\n\n<div class="sgml-graph-slot" data-graph-index="'+index+'"></div>\n\n';
			cursor=end;re.lastIndex=end;
		}
		return out+source.slice(cursor);
	}

	/* ---------------- graph command language ---------------- */

	const FN_OK=new Set(['x','sin','cos','tan','asin','acos','atan','sqrt','abs','log','ln','exp','pi','e','floor','ceil','round','min','max','pow','sign']);
	function compileFn(text){
		let s=text.replace(/^\s*(?:y|f\s*\(\s*x\s*\))\s*=\s*/i,'').trim();
		if(!s)throw new Error('empty function');
		if(/[^\w\s+\-*/^().,%]/.test(s))throw new Error('unsupported character in function');
		s=s.replace(/\bln\b/g,'log').replace(/(\d|\))\s*(?=x\b|\()/g,'$1*').replace(/\^/g,'**');
		const bad=(s.match(/[A-Za-z_]\w*/g)||[]).find(w=>!FN_OK.has(w));
		if(bad)throw new Error('unknown name "'+bad+'"');
		const body=s.replace(/\b(sin|cos|tan|asin|acos|atan|sqrt|abs|log|exp|floor|ceil|round|min|max|pow|sign)\b/g,'Math.$1')
			.replace(/\bpi\b/g,'Math.PI').replace(/\be\b/g,'Math.E');
		const f=new Function('x','"use strict";return ('+body+');');
		f(1);
		return f;
	}

	function takeStyle(parts){
		const st={color:null,dash:false,w:null,rest:[]};
		for(let k=0;k<parts.length;k++){
			const t=parts[k].toLowerCase();
			if((t==='col'||t==='color')&&HEX.test(parts[k+1]||'')){st.color=parts[++k];}
			else if(t==='line'&&/^(broken|dashed|dotted)$/i.test(parts[k+1]||'')){st.dash=true;k++;}
			else if(t==='broken'||t==='dashed'){st.dash=true;}
			else if((t==='w'||t==='width')&&/^\d+(\.\d+)?$/.test(parts[k+1]||'')){st.w=+parts[++k];}
			else st.rest.push(parts[k]);
		}
		return st;
	}

	const KEYS=new Set(['col','color','line','broken','dashed','dotted','w','width','label','start','end','showpoint','showlength','showslope','arrow','fill','showradius']);
	const isQ=t=>/^(["']).*\1$/.test(t||'');
	const unq=t=>isQ(t)?t.slice(1,-1):t;
	const tokenize=s=>s.match(/"[^"]*"|'[^']*'|\S+/g)||[];
	const isNum=t=>new RegExp('^'+NUM+'$','i').test(t||'');
	const nf=v=>String(+(+v).toFixed(4));
	const PT=(x,y)=>'('+nf(x)+', '+nf(y)+')';

	// Quoted text is taken whole; unquoted text runs until the next option word.
	function readText(tokens,i){
		if(i>=tokens.length)return[null,i];
		if(isQ(tokens[i]))return[unq(tokens[i]),i+1];
		const parts=[];let j=i;
		while(j<tokens.length&&!isQ(tokens[j])&&!KEYS.has(tokens[j].toLowerCase())){parts.push(tokens[j]);j++;}
		return[parts.join(' '),j];
	}

	function parseOpts(tokens){
		const o={color:null,dash:false,w:null,label:null,start:null,end:null,showPoint:null,showLength:false,showSlope:false,arrow:false,fill:false,showRadius:false,bad:null};
		for(let i=0;i<tokens.length;){
			const t=tokens[i],l=t.toLowerCase();
			if((l==='col'||l==='color')&&HEX.test(tokens[i+1]||'')){o.color=tokens[i+1];i+=2;}
			else if(l==='line'&&/^(broken|dashed|dotted)$/i.test(tokens[i+1]||'')){o.dash=true;i+=2;}
			else if(l==='broken'||l==='dashed'||l==='dotted'){o.dash=true;i++;}
			else if((l==='w'||l==='width')&&/^\d+(\.\d+)?$/.test(tokens[i+1]||'')){o.w=+tokens[i+1];i+=2;}
			else if(l==='label'||l==='start'||l==='end'){
				const r=readText(tokens,i+1);
				if(!r[0]){o.bad='"'+t+'" needs text, e.g. '+t+' "Name"';break;}
				o[l]=r[0];i=r[1];
			}
			else if(l==='showpoint'){
				const nx=(tokens[i+1]||'').toLowerCase();
				if((nx==='start'||nx==='end'||nx==='both')&&!isQ(tokens[i+2])){o.showPoint=nx;i+=2;}
				else{o.showPoint='both';i++;}
			}
			else if(l==='showlength'){o.showLength=true;i++;}
			else if(l==='showslope'){o.showSlope=true;i++;}
			else if(l==='arrow'){o.arrow=true;i++;}
			else if(l==='fill'){o.fill=true;i++;}
			else if(l==='showradius'){o.showRadius=true;i++;}
			else{o.bad='unknown word "'+t+'"';break;}
		}
		return o;
	}

	function parseGraph(block){
		const g={lines:[],points:[],fns:[],circles:[],texts:[],view:null,grid:true,axes:true,errors:[]};
		const {kids,loose}=splitChildren(block.content);
		const chunks=kids.filter(k=>['linegraph','fngraph','scatter','pointgraph','plotgraph','graphlayer'].includes(k.name)).map(k=>k.body);
		if(loose)chunks.push(loose);
		chunks.join('\n').split(/\r?\n/).forEach((raw,i)=>{
			// "//" starts a comment, except inside quoted text
			const line=raw.replace(/("[^"]*"|'[^']*')|\/\/.*$/g,(m,q)=>q||'').trim();
			if(!line)return;
			const err=m=>g.errors.push('Line '+(i+1)+': '+m);
			const cmd=(line.match(/^[A-Za-z]+/)||[''])[0].toLowerCase();

			if(cmd==='fn'){
				const tk=tokenize(line.slice(2));
				let cut=tk.findIndex(t=>isQ(t)||KEYS.has(t.toLowerCase()));
				if(cut<0)cut=tk.length;
				const o=parseOpts(tk.slice(cut));
				if(o.bad)return err(o.bad);
				try{g.fns.push({f:compileFn(tk.slice(0,cut).join(' ')),src:tk.slice(0,cut).join(' '),color:o.color,dash:o.dash,w:o.w,label:o.label});}
				catch(e){err(e.message);}
				return;
			}
			let m;
			if((m=line.match(/^(grid|axes)\s+(on|off)$/i))){g[m[1].toLowerCase()]=m[2].toLowerCase()==='on';return;}

			const qi=line.search(/["']/);
			const head=(qi<0?line:line.slice(0,qi)).replace(/(\d)\s*,\s*(?=[-+.\d])/g,'$1 ');
			const tk=tokenize(head+(qi<0?'':line.slice(qi)));
			tk.shift();
			const hasTo=tk[2]&&tk[2].toLowerCase()==='to';

			if(cmd==='crt'){
				if(!(isNum(tk[0])&&isNum(tk[1])&&hasTo&&isNum(tk[3])&&isNum(tk[4])))return err('expected "crt x1 y1 to x2 y2"');
				const o=parseOpts(tk.slice(5));if(o.bad)return err(o.bad);
				g.lines.push({x1:+tk[0],y1:+tk[1],x2:+tk[3],y2:+tk[4],color:o.color,dash:o.dash,w:o.w,label:o.label,start:o.start,end:o.end,showPoint:o.showPoint,showLength:o.showLength,showSlope:o.showSlope,arrow:o.arrow});
			}else if(cmd==='pt'){
				if(!(isNum(tk[0])&&isNum(tk[1])))return err('expected "pt x y"');
				const o=parseOpts(tk.slice(2));if(o.bad)return err(o.bad);
				g.points.push({x:+tk[0],y:+tk[1],label:o.label,color:o.color,showPoint:!!o.showPoint});
			}else if(cmd==='circ'||cmd==='circle'){
				if(!(isNum(tk[0])&&isNum(tk[1])&&isNum(tk[2])))return err('expected "circ x y radius"');
				const o=parseOpts(tk.slice(3));if(o.bad)return err(o.bad);
				g.circles.push({x:+tk[0],y:+tk[1],r:Math.abs(+tk[2]),color:o.color,dash:o.dash,w:o.w,label:o.label,showPoint:!!o.showPoint,showRadius:o.showRadius,fill:o.fill});
			}else if(cmd==='txt'){
				if(!(isNum(tk[0])&&isNum(tk[1])))return err('expected "txt x y text"');
				const rest=tk.slice(2);
				let ci=rest.findIndex(t=>/^(col|color)$/i.test(t));if(ci<0)ci=rest.length;
				const o=parseOpts(rest.slice(ci));if(o.bad)return err(o.bad);
				g.texts.push({x:+tk[0],y:+tk[1],text:rest.slice(0,ci).map(unq).join(' '),color:o.color});
			}else if(cmd==='view'){
				if(!(isNum(tk[0])&&isNum(tk[1])&&hasTo&&isNum(tk[3])&&isNum(tk[4])))return err('expected "view x1 y1 to x2 y2"');
				g.view={x1:+tk[0],y1:+tk[1],x2:+tk[3],y2:+tk[4]};
			}else err('unknown command (use crt, pt, fn, circ, txt, view, grid, axes)');
		});
		return g;
	}

	/* ---------------- interactive plane ---------------- */

	function mountGraph(slot,block){
		const g=parseGraph(block);
		const a=block.attrs;
		const height=Math.max(200,Math.min(1000,parseInt(a.height,10)||360));
		const accent=HEX.test(a.accent||'')?a.accent:'#2f6df6';
		const interactive=!/^(false|off|no|0)$/i.test(String(a.interactive===undefined?'true':a.interactive));
		const root=document.createElement('section');
		root.className='sgml-graph';
		root.style.setProperty('--g-accent',accent);
		root.innerHTML=
			(a.title?'<div class="sgml-graph-head">'+esc(a.title)+'</div>':'')+
			'<div class="sgml-graph-stage" style="height:'+height+'px"><canvas tabindex="0" aria-label="'+esc(a.title||'Graph')+'. Drag to pan, pinch to zoom'+(interactive?', tap a point or line for details':'')+'."></canvas>'+
			'<span class="sgml-graph-xy">0, 0</span>'+
			'<span class="sgml-graph-btns"><button type="button" data-z="in" aria-label="Zoom in">+</button><button type="button" data-z="out" aria-label="Zoom out">\u2212</button><button type="button" data-z="fit" aria-label="Fit to content">\u2922</button></span>'+
			'<div class="sgml-graph-info" hidden><span></span><button type="button" aria-label="Close details">\u00d7</button></div></div>'+
			(g.errors.length?'<div class="sgml-graph-err">'+g.errors.slice(0,4).map(esc).join('<br>')+'</div>':'');
		slot.replaceWith(root);

		const cv=root.querySelector('canvas'),ctx=cv.getContext('2d'),xy=root.querySelector('.sgml-graph-xy');
		const infoEl=root.querySelector('.sgml-graph-info'),infoTxt=infoEl.firstChild;
		let W=0,H=0,dpr=1,view={cx:0,cy:0,s:20},sel=null;
		const sx=x=>W/2+(x-view.cx)*view.s, sy=y=>H/2-(y-view.cy)*view.s;
		const wx=px=>view.cx+(px-W/2)/view.s, wy=py=>view.cy-(py-H/2)/view.s;
		const hasContent=()=>g.lines.length||g.points.length||g.circles.length||g.texts.length;

		function fit(){
			if(g.view){setBox(g.view.x1,g.view.y1,g.view.x2,g.view.y2);return;}
			if(!hasContent()){setBox(-10,-6,10,6);return;}
			let a1=0,b1=0,c1=0,d1=0;
			const add=(x,y)=>{if(isFinite(x)&&isFinite(y)){a1=Math.min(a1,x);c1=Math.max(c1,x);b1=Math.min(b1,y);d1=Math.max(d1,y);}};
			g.lines.forEach(l=>{add(l.x1,l.y1);add(l.x2,l.y2);});
			g.points.forEach(p=>add(p.x,p.y));
			g.circles.forEach(c=>{add(c.x-c.r,c.y-c.r);add(c.x+c.r,c.y+c.r);});
			g.texts.forEach(t=>add(t.x,t.y));
			setBox(a1,b1,c1,d1);
		}
		function setBox(x1,y1,x2,y2){
			const w=Math.max(Math.abs(x2-x1),1e-6),h=Math.max(Math.abs(y2-y1),1e-6);
			view.s=Math.min(W/(w*1.3),H/(h*1.3));
			view.cx=(x1+x2)/2;view.cy=(y1+y2)/2;draw();
		}
		function niceStep(px){
			const raw=px/view.s,p=Math.pow(10,Math.floor(Math.log10(raw)));
			for(const m of [1,2,5,10])if(m*p>=raw)return m*p;
			return 10*p;
		}
		const lenOf=l=>Math.hypot(l.x2-l.x1,l.y2-l.y1);
		const slopeOf=l=>l.x2===l.x1?'\u221e':nf((l.y2-l.y1)/(l.x2-l.x1));
		const fnAt=(f,x)=>{try{const y=f(x);return typeof y==='number'&&isFinite(y)?y:NaN;}catch(e){return NaN;}};

		function draw(){
			if(!W||!H)return;
			const cs=getComputedStyle(root),ink=cs.color||'#222';
			let surf=cs.backgroundColor;
			if(!surf||/transparent|rgba\(\s*0,\s*0,\s*0,\s*0\s*\)/.test(surf))surf='#fff';
			ctx.setTransform(dpr,0,0,dpr,0,0);
			ctx.clearRect(0,0,W,H);
			ctx.font='12px system-ui,sans-serif';
			const step=niceStep(56),minor=step/5;
			const x0=wx(0),x1=wx(W),yT=wy(0),yB=wy(H);
			const ax=sx(0),ay=sy(0);
			if(g.grid){
				ctx.lineWidth=1;
				[[minor,.08],[step,.16]].forEach(([st,al])=>{
					ctx.globalAlpha=al;ctx.strokeStyle=ink;ctx.beginPath();
					for(let x=Math.ceil(x0/st)*st;x<=x1;x+=st){const p=Math.round(sx(x))+.5;ctx.moveTo(p,0);ctx.lineTo(p,H);}
					for(let y=Math.ceil(yB/st)*st;y<=yT;y+=st){const p=Math.round(sy(y))+.5;ctx.moveTo(0,p);ctx.lineTo(W,p);}
					ctx.stroke();
				});
				ctx.globalAlpha=1;
			}
			if(g.axes){
				ctx.globalAlpha=.55;ctx.strokeStyle=ink;ctx.lineWidth=1.5;ctx.beginPath();
				if(ax>=0&&ax<=W){ctx.moveTo(ax,0);ctx.lineTo(ax,H);}
				if(ay>=0&&ay<=H){ctx.moveTo(0,ay);ctx.lineTo(W,ay);}
				ctx.stroke();ctx.globalAlpha=.7;ctx.fillStyle=ink;
				const ty=Math.min(Math.max(ay+5,4),H-18);
				ctx.textAlign='center';ctx.textBaseline='top';
				for(let x=Math.ceil(x0/step)*step;x<=x1;x+=step){if(Math.abs(x)<step/1e6)continue;ctx.fillText(fmt(x),sx(x),ty);}
				const left=ax<40;ctx.textAlign=left?'left':'right';ctx.textBaseline='middle';
				const tx=left?Math.max(ax+6,6):Math.min(ax-6,W-6);
				for(let y=Math.ceil(yB/step)*step;y<=yT;y+=step){if(Math.abs(y)<step/1e6)continue;ctx.fillText(fmt(y),tx,sy(y));}
				ctx.globalAlpha=1;
			}

			/* label helpers */
			const rr=(x,y,w,h,r)=>{ctx.beginPath();if(ctx.roundRect)ctx.roundRect(x,y,w,h,r);else ctx.rect(x,y,w,h);};
			const pill=(text,x,y,o)=>{
				o=o||{};const col=o.color||ink,align=o.align||'center',base=o.base||'middle';
				ctx.font=(o.bold?'600 ':'')+'12px system-ui,sans-serif';
				const pw=ctx.measureText(text).width+10,ph=18;
				let bx=align==='left'?x:align==='right'?x-pw:x-pw/2;
				let by=base==='top'?y:base==='bottom'?y-ph:y-ph/2;
				bx=Math.max(2,Math.min(W-pw-2,bx));by=Math.max(2,Math.min(H-ph-2,by));
				ctx.globalAlpha=.92;ctx.fillStyle=surf;rr(bx,by,pw,ph,5);ctx.fill();
				ctx.globalAlpha=.7;ctx.strokeStyle=col;ctx.lineWidth=1.2;rr(bx,by,pw,ph,5);ctx.stroke();
				ctx.globalAlpha=1;ctx.fillStyle=ink;ctx.textAlign='left';ctx.textBaseline='middle';
				ctx.fillText(text,bx+5,by+ph/2+.5);
			};
			const away=(px,py,qx,qy,d)=>{
				let dx=px-qx,dy=py-qy;const L=Math.hypot(dx,dy);
				if(L<1)return{x:px,y:py-d,align:'center',base:'bottom'};
				dx/=L;dy/=L;
				return{x:px+dx*d,y:py+dy*d,align:dx>.35?'left':dx<-.35?'right':'center',base:dy>.35?'top':dy<-.35?'bottom':'middle'};
			};

			ctx.lineCap='round';ctx.lineJoin='round';
			const dash=()=>{const d=Math.max(6,Math.min(14,view.s*.4));return[d,d*.7];};
			let fi=0;
			const fnCols=[];
			g.fns.forEach(fn=>{
				const col=fn.color||PALETTE[(fi++)%PALETTE.length];fnCols.push(col);
				ctx.strokeStyle=col;ctx.lineWidth=fn.w||2.5;ctx.setLineDash(fn.dash?dash():[]);
				ctx.beginPath();let pen=false,prev=null;
				for(let px=0;px<=W;px+=1.5){
					const y=fnAt(fn.f,wx(px));
					if(isNaN(y)||Math.abs(sy(y))>H*8){pen=false;prev=null;continue;}
					const py=sy(y);
					if(pen&&prev!==null&&Math.abs(py-prev)>H*2)pen=false;
					if(pen)ctx.lineTo(px,py);else ctx.moveTo(px,py);
					pen=true;prev=py;
				}
				ctx.stroke();
			});
			g.circles.forEach(c=>{
				const col=c.color||ink;
				ctx.beginPath();ctx.arc(sx(c.x),sy(c.y),Math.abs(c.r*view.s),0,6.2832);
				if(c.fill){ctx.globalAlpha=.16;ctx.fillStyle=col;ctx.fill();ctx.globalAlpha=1;}
				ctx.strokeStyle=col;ctx.lineWidth=c.w||2.5;ctx.setLineDash(c.dash?dash():[]);ctx.stroke();
			});
			g.lines.forEach(l=>{
				const col=l.color||ink,X1=sx(l.x1),Y1=sy(l.y1),X2=sx(l.x2),Y2=sy(l.y2);
				ctx.strokeStyle=col;ctx.lineWidth=l.w||2.5;ctx.setLineDash(l.dash?dash():[]);
				ctx.beginPath();ctx.moveTo(X1,Y1);ctx.lineTo(X2,Y2);ctx.stroke();
				ctx.setLineDash([]);ctx.fillStyle=col;
				if(l.arrow&&Math.hypot(X2-X1,Y2-Y1)>8){
					const ang=Math.atan2(Y2-Y1,X2-X1),hl=13+(l.w||2.5);
					ctx.beginPath();ctx.moveTo(X2,Y2);
					ctx.lineTo(X2-hl*Math.cos(ang-.4),Y2-hl*Math.sin(ang-.4));
					ctx.lineTo(X2-hl*Math.cos(ang+.4),Y2-hl*Math.sin(ang+.4));ctx.closePath();ctx.fill();
				}
				ctx.beginPath();ctx.arc(X1,Y1,3.5,0,6.2832);ctx.fill();
				if(!l.arrow){ctx.beginPath();ctx.arc(X2,Y2,3.5,0,6.2832);ctx.fill();}
			});
			ctx.setLineDash([]);
			g.points.forEach(p=>{ctx.fillStyle=p.color||accent;ctx.beginPath();ctx.arc(sx(p.x),sy(p.y),5,0,6.2832);ctx.fill();});
			g.texts.forEach(t=>{ctx.fillStyle=t.color||ink;ctx.textAlign='left';ctx.textBaseline='middle';ctx.fillText(t.text,sx(t.x),sy(t.y));});

			/* labels on top of the shapes */
			g.lines.forEach(l=>{
				const col=l.color||ink,X1=sx(l.x1),Y1=sy(l.y1),X2=sx(l.x2),Y2=sy(l.y2);
				[[X1,Y1,X2,Y2,l.start,l.x1,l.y1,1],[X2,Y2,X1,Y1,l.end,l.x2,l.y2,2]].forEach(e=>{
					const sp=l.showPoint==='both'||(l.showPoint==='start'&&e[7]===1)||(l.showPoint==='end'&&e[7]===2);
					const parts=[];if(e[4])parts.push(e[4]);if(sp)parts.push(PT(e[5],e[6]));
					if(!parts.length)return;
					const an=away(e[0],e[1],e[2],e[3],10);
					pill(parts.join(' '),an.x,an.y,{align:an.align,base:an.base,color:col,bold:!!e[4]&&!sp});
				});
				let nx=-(Y2-Y1),ny=X2-X1;const nl=Math.hypot(nx,ny);
				if(nl>1){nx/=nl;ny/=nl;if(ny>0||(ny===0&&nx<0)){nx=-nx;ny=-ny;}}else{nx=0;ny=-1;}
				const mx=(X1+X2)/2,my=(Y1+Y2)/2;
				if(l.label)pill(l.label,mx+nx*15,my+ny*15,{color:col,bold:true});
				const stats=[];
				if(l.showLength)stats.push('length '+nf(lenOf(l)));
				if(l.showSlope)stats.push('slope '+slopeOf(l));
				if(stats.length){const sg=l.label?-1:1;pill(stats.join(' \u00b7 '),mx+sg*nx*15,my+sg*ny*15,{color:col});}
			});
			g.points.forEach(p=>{
				const parts=[];if(p.label)parts.push(p.label);if(p.showPoint)parts.push(PT(p.x,p.y));
				if(parts.length)pill(parts.join(' '),sx(p.x)+9,sy(p.y)-7,{align:'left',base:'bottom',color:p.color||accent,bold:!!p.label&&!p.showPoint});
			});
			g.circles.forEach(c=>{
				const col=c.color||ink,X=sx(c.x),Y=sy(c.y),R=Math.abs(c.r*view.s);
				if(c.label)pill(c.label,X,Y-R-6,{base:'bottom',color:col,bold:true});
				if(c.showRadius)pill('r = '+nf(c.r),X+R+8,Y,{align:'left',color:col});
				if(c.showPoint){ctx.fillStyle=col;ctx.beginPath();ctx.arc(X,Y,3.5,0,6.2832);ctx.fill();pill(PT(c.x,c.y),X+8,Y+8,{align:'left',base:'top',color:col});}
			});
			g.fns.forEach((fn,i)=>{
				if(!fn.label)return;
				const px=Math.max(40,W-90),y=fnAt(fn.f,wx(px));
				if(!isNaN(y))pill(fn.label,px,sy(y)-12,{base:'bottom',color:fnCols[i],bold:true});
			});

			/* selection highlight */
			if(sel){
				ctx.save();ctx.lineCap='round';
				if(sel.type==='line'){
					const l=g.lines[sel.i];ctx.globalAlpha=.3;ctx.strokeStyle=accent;ctx.lineWidth=(l.w||2.5)+9;
					ctx.beginPath();ctx.moveTo(sx(l.x1),sy(l.y1));ctx.lineTo(sx(l.x2),sy(l.y2));ctx.stroke();
				}else if(sel.type==='circle'){
					const c=g.circles[sel.i];ctx.globalAlpha=.3;ctx.strokeStyle=accent;ctx.lineWidth=(c.w||2.5)+9;
					ctx.beginPath();ctx.arc(sx(c.x),sy(c.y),Math.abs(c.r*view.s),0,6.2832);ctx.stroke();
				}else if(sel.type==='fn'){
					ctx.globalAlpha=.55;ctx.strokeStyle=ink;ctx.lineWidth=1;ctx.setLineDash([4,4]);
					ctx.beginPath();ctx.moveTo(sx(sel.x),sy(0));ctx.lineTo(sx(sel.x),sy(sel.y));ctx.moveTo(sx(0),sy(sel.y));ctx.lineTo(sx(sel.x),sy(sel.y));ctx.stroke();
				}
				ctx.restore();ctx.setLineDash([]);
				ctx.beginPath();ctx.arc(sx(sel.x),sy(sel.y),8,0,6.2832);ctx.fillStyle=surf;ctx.fill();
				ctx.lineWidth=3;ctx.strokeStyle=accent;ctx.stroke();
				ctx.beginPath();ctx.arc(sx(sel.x),sy(sel.y),3,0,6.2832);ctx.fillStyle=accent;ctx.fill();
				pill(PT(sel.x,sel.y),sx(sel.x)+13,sy(sel.y)-13,{align:'left',base:'bottom',color:accent,bold:true});
			}
		}

		/* ---- hit testing and details ---- */
		function hit(px,py){
			let best=null;
			const consider=(d,lim,bonus,s)=>{if(d>lim)return;const sc=d-bonus;if(!best||sc<best.sc){s.sc=sc;best=s;}};
			g.points.forEach((p,i)=>consider(Math.hypot(sx(p.x)-px,sy(p.y)-py),18,8,{type:'point',i,x:p.x,y:p.y}));
			g.lines.forEach((l,i)=>{
				[[l.x1,l.y1,1],[l.x2,l.y2,2]].forEach(e=>consider(Math.hypot(sx(e[0])-px,sy(e[1])-py),16,5,{type:'end',i,which:e[2],x:e[0],y:e[1]}));
				const X1=sx(l.x1),Y1=sy(l.y1),dx=sx(l.x2)-X1,dy=sy(l.y2)-Y1,L2=dx*dx+dy*dy;
				let t=L2?((px-X1)*dx+(py-Y1)*dy)/L2:0;t=Math.max(0,Math.min(1,t));
				consider(Math.hypot(X1+t*dx-px,Y1+t*dy-py),12,0,{type:'line',i,x:l.x1+t*(l.x2-l.x1),y:l.y1+t*(l.y2-l.y1)});
			});
			g.circles.forEach((c,i)=>{
				const dc=Math.hypot(sx(c.x)-px,sy(c.y)-py);
				const vx=wx(px)-c.x,vy=wy(py)-c.y,vl=Math.hypot(vx,vy)||1;
				consider(Math.abs(dc-Math.abs(c.r*view.s)),12,0,{type:'circle',i,x:c.x+c.r*vx/vl,y:c.y+c.r*vy/vl});
			});
			g.fns.forEach((fn,i)=>{
				const x=wx(px),y=fnAt(fn.f,x);
				if(!isNaN(y))consider(Math.abs(sy(y)-py),14,0,{type:'fn',i,x,y});
			});
			return best;
		}
		function infoHTML(s){
			const nm=v=>v?'<b>'+esc(v)+'</b> ':'';
			const J=' \u00b7 ';
			if(s.type==='point'){const p=g.points[s.i];return nm(p.label)+'Point '+PT(p.x,p.y);}
			if(s.type==='end'){
				const l=g.lines[s.i];
				return nm(s.which===1?l.start:l.end)+'Line end '+PT(s.x,s.y)+J+(l.label?esc(l.label)+' ':'line ')+'length '+nf(lenOf(l));
			}
			if(s.type==='line'){
				const l=g.lines[s.i];
				return nm(l.label)+'Line '+PT(l.x1,l.y1)+' \u2192 '+PT(l.x2,l.y2)+J+'length '+nf(lenOf(l))+J+'slope '+slopeOf(l)+J+'midpoint '+PT((l.x1+l.x2)/2,(l.y1+l.y2)/2);
			}
			if(s.type==='circle'){
				const c=g.circles[s.i];
				return nm(c.label)+'Circle centre '+PT(c.x,c.y)+J+'radius '+nf(c.r)+J+'circumference '+nf(2*Math.PI*c.r)+J+'area '+nf(Math.PI*c.r*c.r);
			}
			const fn=g.fns[s.i];
			return nm(fn.label)+'y = '+esc(fn.src)+J+'at '+PT(s.x,s.y);
		}
		function setSel(s){
			sel=s;
			if(s){infoTxt.innerHTML=infoHTML(s);infoEl.hidden=false;}else infoEl.hidden=true;
			draw();
		}
		infoEl.querySelector('button').addEventListener('click',()=>setSel(null));
		cv.addEventListener('keydown',e=>{if(e.key==='Escape')setSel(null);});

		function resize(){
			const r=cv.getBoundingClientRect();
			if(!r.width||!r.height)return;
			const first=!W;
			dpr=window.devicePixelRatio||1;W=r.width;H=r.height;
			cv.width=Math.round(W*dpr);cv.height=Math.round(H*dpr);
			if(first)fit();else draw();
		}

		/* pan / pinch / tap / wheel */
		const ptrs=new Map();let last=null,tap=null;
		const pos=e=>{const r=cv.getBoundingClientRect();return{x:e.clientX-r.left,y:e.clientY-r.top};};
		const pinch=()=>{const [p,q]=[...ptrs.values()];return{x:(p.x+q.x)/2,y:(p.y+q.y)/2,d:Math.hypot(p.x-q.x,p.y-q.y)||1};};
		function zoomAt(px,py,f){
			const X=wx(px),Y=wy(py);
			view.s=Math.min(Math.max(view.s*f,1e-4),1e6);
			view.cx=X-(px-W/2)/view.s;view.cy=Y+(py-H/2)/view.s;
		}
		cv.addEventListener('pointerdown',e=>{
			cv.setPointerCapture(e.pointerId);
			const p=pos(e),first=ptrs.size===0;
			ptrs.set(e.pointerId,p);
			if(first)tap={t:Date.now(),travel:0,ok:true};else if(tap)tap.ok=false;
			last=ptrs.size===2?pinch():null;
		});
		cv.addEventListener('pointermove',e=>{
			const p=pos(e);xy.textContent=fmt(+wx(p.x).toFixed(3))+', '+fmt(+wy(p.y).toFixed(3));
			if(!ptrs.has(e.pointerId)){
				if(interactive&&e.pointerType==='mouse')cv.style.cursor=hit(p.x,p.y)?'pointer':'';
				return;
			}
			const prev=ptrs.get(e.pointerId);ptrs.set(e.pointerId,p);
			if(ptrs.size===1){
				if(tap)tap.travel+=Math.abs(p.x-prev.x)+Math.abs(p.y-prev.y);
				view.cx-=(p.x-prev.x)/view.s;view.cy+=(p.y-prev.y)/view.s;
			}else if(ptrs.size===2){
				if(tap)tap.ok=false;
				const now=pinch();
				if(last){view.cx-=(now.x-last.x)/view.s;view.cy+=(now.y-last.y)/view.s;zoomAt(now.x,now.y,now.d/last.d);}
				last=now;
			}
			draw();
		});
		const up=e=>{
			const isTap=e.type==='pointerup'&&interactive&&tap&&tap.ok&&ptrs.size===1&&tap.travel<8&&Date.now()-tap.t<600;
			ptrs.delete(e.pointerId);
			last=ptrs.size===2?pinch():null;
			if(isTap)setSel(hit(pos(e).x,pos(e).y));
		};
		cv.addEventListener('pointerup',up);cv.addEventListener('pointercancel',up);
		// Wheel zooms only with Ctrl/\u2318 or once the graph is focused, so page scrolling still works.
		cv.addEventListener('wheel',e=>{
			if(!(e.ctrlKey||e.metaKey||document.activeElement===cv))return;
			e.preventDefault();const p=pos(e);
			zoomAt(p.x,p.y,Math.exp(-e.deltaY*(e.ctrlKey?.01:.0015)));draw();
		},{passive:false});
		cv.addEventListener('dblclick',e=>{const p=pos(e);zoomAt(p.x,p.y,2);draw();});
		root.querySelector('.sgml-graph-btns').addEventListener('click',e=>{
			const b=e.target.closest('button[data-z]');if(!b)return;
			if(b.dataset.z==='fit')fit();
			else{zoomAt(W/2,H/2,b.dataset.z==='in'?1.5:1/1.5);draw();}
		});

		if(typeof ResizeObserver!=='undefined')new ResizeObserver(resize).observe(cv);
		else{window.addEventListener('resize',resize);}
		resize();
	}

	/* ---------------- charts (SVG) ---------------- */

	function parseChart(block){
		const rows=[],seriesList=[];let cur=null;
		block.content.split(/\r?\n/).forEach(raw=>{
			const line=raw.replace(/\/\/.*$/,'').trim();
			if(!line)return;
			let m;
			if((m=line.match(/^series\s+(.*)$/i))){
				const st=takeStyle(m[1].trim().split(/\s+/));
				cur={name:st.rest.join(' '),color:st.color,data:new Map()};seriesList.push(cur);return;
			}
			m=line.match(new RegExp('^(.*?)\\s*[:=]?\\s+('+NUM+')\\s*(?:col(?:or)?\\s+(#[0-9a-f]+))?$','i'))||line.match(new RegExp('^(.*?)\\s*[:=]\\s*('+NUM+')\\s*(?:col(?:or)?\\s+(#[0-9a-f]+))?$','i'));
			if(!m)return;
			if(!cur){cur={name:'',color:null,data:new Map()};seriesList.push(cur);}
			const label=m[1].replace(/^["']|["']$/g,'').trim();
			cur.data.set(label,{v:+m[2],color:m[3]&&HEX.test(m[3])?m[3]:null});
			if(!rows.includes(label))rows.push(label);
		});
		return{cats:rows,series:seriesList};
	}

	function niceMax(v){
		if(v<=0)return 1;
		const p=Math.pow(10,Math.floor(Math.log10(v)));
		for(const m of [1,2,2.5,5,10])if(m*p>=v)return m*p;
		return 10*p;
	}

	function buildChart(block){
		const a=block.attrs,type=String(a.type||'bar').toLowerCase();
		const {cats,series}=parseChart(block);
		if(!cats.length)return '<div class="sgml-graph-err">Chart has no data. Write one "Label value" per line.</div>';
		const colorOf=(si,ci)=>{
			const s=series[si],d=s.data.get(cats[ci]);
			if(d&&d.color)return d.color;
			if(series.length===1&&(type==='pie'||type==='donut'||a.colorful))return PALETTE[ci%PALETTE.length];
			return s.color||PALETTE[si%PALETTE.length];
		};
		const val=(si,ci)=>{const d=series[si].data.get(cats[ci]);return d?d.v:0;};
		const Wd=640;let svg='',legend='';

		if(type==='pie'||type==='donut'){
			const total=cats.reduce((t,_,i)=>t+Math.max(0,val(0,i)),0)||1;
			const R=120,cx=Wd/2,cy=150,hole=type==='donut'?R*.55:0;let ang=-Math.PI/2;
			svg='<svg viewBox="0 0 '+Wd+' 300" role="img">';
			cats.forEach((c,i)=>{
				const v=Math.max(0,val(0,i)),frac=v/total;if(frac<=0)return;
				const a2=ang+frac*Math.PI*2,col=colorOf(0,i);
				const P=(r,t)=>(cx+r*Math.cos(t)).toFixed(2)+' '+(cy+r*Math.sin(t)).toFixed(2);
				let d;
				if(frac>=.9999)d='M'+P(R,0)+'A'+R+' '+R+' 0 1 1 '+P(R,Math.PI)+'A'+R+' '+R+' 0 1 1 '+P(R,0)+(hole?'M'+P(hole,0)+'A'+hole+' '+hole+' 0 1 0 '+P(hole,Math.PI)+'A'+hole+' '+hole+' 0 1 0 '+P(hole,0):'')+'Z';
				else{const big=frac>.5?1:0;d='M'+P(R,ang)+'A'+R+' '+R+' 0 '+big+' 1 '+P(R,a2)+(hole?'L'+P(hole,a2)+'A'+hole+' '+hole+' 0 '+big+' 0 '+P(hole,ang)+'Z':'L'+cx+' '+cy+'Z');}
				svg+='<path d="'+d+'" fill="'+col+'" fill-rule="evenodd" stroke="var(--g-surface)" stroke-width="2"><title>'+esc(c)+': '+fmt(v)+' ('+(frac*100).toFixed(1)+'%)</title></path>';
				if(frac>.06){const mid=(ang+a2)/2,rr=hole?(R+hole)/2:R*.65;svg+='<text x="'+(cx+rr*Math.cos(mid)).toFixed(1)+'" y="'+(cy+rr*Math.sin(mid)+4).toFixed(1)+'" text-anchor="middle" class="sgml-chart-pct">'+Math.round(frac*100)+'%</text>';}
				ang=a2;
			});
			svg+='</svg>';
			legend=cats.map((c,i)=>'<span><i style="background:'+colorOf(0,i)+'"></i>'+esc(c)+' <b>'+fmt(val(0,i))+'</b></span>').join('');
		}else{
			const horiz=type==='hbar',isLine=type==='line'||type==='area';
			let max=0,min=0;
			series.forEach((s,si)=>cats.forEach((c,ci)=>{const v=val(si,ci);max=Math.max(max,v);min=Math.min(min,v);}));
			const top=niceMax(max),bot=min<0?-niceMax(-min):0,range=(top-bot)||1;
			const stack=a.stacked&&!isLine;
			let topS=top;
			if(stack){topS=niceMax(Math.max(...cats.map((c,ci)=>series.reduce((t,_,si)=>t+Math.max(0,val(si,ci)),0))));}
			const hi=stack?topS:top,rg=(hi-bot)||1;
			const L=horiz?110:48,Rm=18,T=16,B=horiz?28:46,Hh=horiz?Math.max(240,cats.length*(series.length*16+16)+T+B):300;
			const pw=Wd-L-Rm,ph=Hh-T-B;
			svg='<svg viewBox="0 0 '+Wd+' '+Hh+'" role="img">';
			const ticks=5;
			for(let i=0;i<=ticks;i++){
				const v=bot+rg*i/ticks;
				if(horiz){const x=L+pw*i/ticks;svg+='<line x1="'+x+'" y1="'+T+'" x2="'+x+'" y2="'+(T+ph)+'" class="sgml-chart-grid"/><text x="'+x+'" y="'+(Hh-8)+'" text-anchor="middle" class="sgml-chart-tick">'+fmt(+v.toPrecision(4))+'</text>';}
				else{const y=T+ph-ph*i/ticks;svg+='<line x1="'+L+'" y1="'+y+'" x2="'+(L+pw)+'" y2="'+y+'" class="sgml-chart-grid"/><text x="'+(L-6)+'" y="'+(y+4)+'" text-anchor="end" class="sgml-chart-tick">'+fmt(+v.toPrecision(4))+'</text>';}
			}
			const n=cats.length;
			if(isLine){
				const slot=pw/n,X=ci=>L+slot*(ci+.5),Y=v=>T+ph-(v-bot)/rg*ph;
				series.forEach((s,si)=>{
					const col=colorOf(si,0),pts=cats.map((c,ci)=>X(ci).toFixed(1)+','+Y(val(si,ci)).toFixed(1));
					if(type==='area')svg+='<polygon points="'+X(0)+','+Y(Math.max(bot,0))+' '+pts.join(' ')+' '+X(n-1)+','+Y(Math.max(bot,0))+'" fill="'+col+'" opacity=".18"/>';
					svg+='<polyline points="'+pts.join(' ')+'" fill="none" stroke="'+col+'" stroke-width="3" stroke-linejoin="round"/>';
					cats.forEach((c,ci)=>{svg+='<circle cx="'+X(ci).toFixed(1)+'" cy="'+Y(val(si,ci)).toFixed(1)+'" r="4.5" fill="'+col+'"><title>'+esc((s.name?s.name+' \u2013 ':'')+c)+': '+fmt(val(si,ci))+'</title></circle>';});
				});
				cats.forEach((c,ci)=>{svg+='<text x="'+X(ci).toFixed(1)+'" y="'+(Hh-B+18)+'" text-anchor="middle" class="sgml-chart-tick">'+esc(c.length>12?c.slice(0,11)+'\u2026':c)+'</text>';});
			}else{
				const slot=(horiz?ph:pw)/n,gap=slot*.22,inner=slot-gap,bw=stack?inner:inner/series.length;
				const zero=horiz?L+(0-bot)/rg*pw:T+ph-(0-bot)/rg*ph;
				cats.forEach((c,ci)=>{
					let acc=0;
					series.forEach((s,si)=>{
						const v=val(si,ci),col=colorOf(si,ci);
						const start=stack?acc:0,endv=stack?acc+v:v;if(stack)acc=endv;
						const off=gap/2+(stack?0:si*bw);
						if(horiz){
							const x1=L+(Math.min(start,endv)-bot)/rg*pw,x2=L+(Math.max(start,endv)-bot)/rg*pw;
							const y=T+slot*ci+off;
							svg+='<rect x="'+x1.toFixed(1)+'" y="'+y.toFixed(1)+'" width="'+Math.max(0,x2-x1).toFixed(1)+'" height="'+(bw-1).toFixed(1)+'" rx="3" fill="'+col+'"><title>'+esc((s.name?s.name+' \u2013 ':'')+c)+': '+fmt(v)+'</title></rect>';
							if(!stack)svg+='<text x="'+(x2+5).toFixed(1)+'" y="'+(y+bw/2+3).toFixed(1)+'" class="sgml-chart-val">'+fmt(v)+'</text>';
						}else{
							const y1=T+ph-(Math.max(start,endv)-bot)/rg*ph,y2=T+ph-(Math.min(start,endv)-bot)/rg*ph;
							const x=L+slot*ci+off;
							svg+='<rect x="'+x.toFixed(1)+'" y="'+y1.toFixed(1)+'" width="'+(bw-1).toFixed(1)+'" height="'+Math.max(0,y2-y1).toFixed(1)+'" rx="3" fill="'+col+'"><title>'+esc((s.name?s.name+' \u2013 ':'')+c)+': '+fmt(v)+'</title></rect>';
							if(!stack&&bw>16)svg+='<text x="'+(x+bw/2).toFixed(1)+'" y="'+(y1-5).toFixed(1)+'" text-anchor="middle" class="sgml-chart-val">'+fmt(v)+'</text>';
						}
					});
					const lab=c.length>(horiz?16:12)?c.slice(0,(horiz?15:11))+'\u2026':c;
					if(horiz)svg+='<text x="'+(L-8)+'" y="'+(T+slot*ci+slot/2+4).toFixed(1)+'" text-anchor="end" class="sgml-chart-tick">'+esc(lab)+'</text>';
					else svg+='<text x="'+(L+slot*ci+slot/2).toFixed(1)+'" y="'+(Hh-B+18)+'" text-anchor="middle" class="sgml-chart-tick">'+esc(lab)+'</text>';
				});
				svg+=horiz?'<line x1="'+zero+'" y1="'+T+'" x2="'+zero+'" y2="'+(T+ph)+'" class="sgml-chart-axis"/>':'<line x1="'+L+'" y1="'+zero+'" x2="'+(L+pw)+'" y2="'+zero+'" class="sgml-chart-axis"/>';
			}
			svg+='</svg>';
			if(series.length>1)legend=series.map((s,si)=>'<span><i style="background:'+colorOf(si,0)+'"></i>'+esc(s.name||'Series '+(si+1))+'</span>').join('');
		}
		return '<div class="sgml-chart-plot">'+svg+'</div>'+(legend?'<div class="sgml-chart-legend">'+legend+'</div>':'');
	}

	/* ---------------- diagrams (HTML) ---------------- */

	const items=text=>String(text||'').split(/\r?\n/).map(l=>l.replace(/\/\/.*$/,'').trim().replace(/^[-*\u2022]\s+/,'')).filter(Boolean);
	const ul=list=>list.length?'<ul>'+list.map(i=>'<li>'+esc(i)+'</li>').join('')+'</ul>':'';

	function buildDiagram(block){
		const {kids}=splitChildren(block.content);
		const by=n=>kids.find(k=>n.includes(k.name));
		const parts=[];
		const d1=by(['difference1','diff1','difference','left','onlya']),d2=by(['difference2','diff2','right','onlyb']);
		const sim=by(['similarities','similarites','similarity','similarity','both','common','same']);
		const accent=HEX.test(block.attrs.accent||'')?block.attrs.accent:null;
		if(d1||d2||sim){
			const t1=(d1&&d1.attrs.title)||'Difference 1',t2=(d2&&d2.attrs.title)||'Difference 2',ts=(sim&&sim.attrs.title)||'Similarities';
			const c1=(d1&&HEX.test(d1.attrs.col||d1.attrs.color||''))?(d1.attrs.col||d1.attrs.color):'#2f6df6';
			const c2=(d2&&HEX.test(d2.attrs.col||d2.attrs.color||''))?(d2.attrs.col||d2.attrs.color):'#e8590c';
			parts.push('<div class="sgml-venn" style="--v1:'+c1+';--v2:'+c2+'"><div class="sgml-venn-c sgml-venn-l"></div><div class="sgml-venn-c sgml-venn-r"></div>'+
				'<div class="sgml-venn-col"><h4>'+esc(t1)+'</h4>'+ul(items(d1&&d1.body))+'</div>'+
				'<div class="sgml-venn-col sgml-venn-mid"><h4>'+esc(ts)+'</h4>'+ul(items(sim&&sim.body))+'</div>'+
				'<div class="sgml-venn-col"><h4>'+esc(t2)+'</h4>'+ul(items(d2&&d2.body))+'</div></div>');
		}
		kids.filter(k=>k.name==='flow'||k.name==='cycle').forEach(k=>{
			const rows=items(k.body).map(r=>r.split(/\s*(?:->|\u2192|=>)\s*/).filter(Boolean));
			parts.push('<div class="sgml-flow'+(k.name==='cycle'?' sgml-flow-cycle':'')+'">'+(k.attrs.title?'<h4>'+esc(k.attrs.title)+'</h4>':'')+
				rows.map(r=>'<div class="sgml-flow-row">'+r.map((n,i)=>(i?'<span class="sgml-flow-arrow" aria-hidden="true">\u2192</span>':'')+'<span class="sgml-flow-node" style="--n:'+PALETTE[i%PALETTE.length]+'">'+esc(n)+'</span>').join('')+(k.name==='cycle'?'<span class="sgml-flow-arrow" aria-hidden="true">\u21BA</span>':'')+'</div>').join('')+'</div>');
		});
		kids.filter(k=>k.name==='timeline').forEach(k=>{
			const rows=items(k.body).map(r=>{const m=r.match(/^(.*?)\s*(?:\||:|\u2014|\s-\s)\s*(.*)$/);return m?[m[1],m[2]]:['',r];});
			parts.push('<ol class="sgml-timeline">'+rows.map((r,i)=>'<li style="--n:'+PALETTE[i%PALETTE.length]+'"><b>'+esc(r[0])+'</b><span>'+esc(r[1])+'</span></li>').join('')+'</ol>');
		});
		if(!parts.length)return '<div class="sgml-graph-err">Empty diagram. Use &lt;difference1&gt;, &lt;similarities&gt;, &lt;difference2&gt;, &lt;flow&gt;, &lt;cycle&gt; or &lt;timeline&gt;.</div>';
		return parts.join('');
	}

	/* ---------------- mount ---------------- */

	function mountStatic(slot,block){
		const root=document.createElement('section');
		root.className='sgml-graph sgml-graph-'+block.kind;
		const a=block.attrs;
		if(HEX.test(a.accent||''))root.style.setProperty('--g-accent',a.accent);
		root.innerHTML=(a.title?'<div class="sgml-graph-head">'+esc(a.title)+'</div>':'')+
			'<div class="sgml-graph-body">'+(block.kind==='chart'?buildChart(block):buildDiagram(block))+'</div>';
		slot.replaceWith(root);
	}

	function setupGraphs(scope){
		const rootEl=scope&&scope.querySelectorAll?scope:document;
		rootEl.querySelectorAll('.sgml-graph-slot[data-graph-index]').forEach(slot=>{
			const block=store()[Number(slot.dataset.graphIndex)];
			if(!block)return;
			try{
				if(block.kind==='graph')mountGraph(slot,block);else mountStatic(slot,block);
			}catch(err){
				slot.className='sgml-graph-err';slot.textContent='Could not render '+block.kind+': '+err.message;
			}
		});
	}

	/* ---------------- pipeline hooks ---------------- */

	const basePre=window.preprocessSGMLExtensions;
	window.preprocessSGMLExtensions=function(source,expandJS){
		const first=extractGraphs(source);
		const text=typeof basePre==='function'?basePre(first,expandJS):expandJS(first);
		return extractGraphs(text);
	};
	const baseReset=window.resetSGMLExtensionState;
	window.resetSGMLExtensionState=function(){window.__sgmlGraphBlocks=[];if(typeof baseReset==='function')baseReset();};
	const baseSetup=window.setupTerminals;
	window.setupTerminals=function(target){
		if(typeof baseSetup==='function')baseSetup(target);
		setupGraphs(target);
	};
	window.setupGraphs=setupGraphs;
	window.__sgmlGraphInternals={compileFn,parseGraph};
})();
