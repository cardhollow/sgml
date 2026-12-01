/*
 * vectorSGML (DrawCode): a compact drawing language that parses once and renders
 * to SVG text or to a canvas. Graph arrows use it today (arrowDesign "...");
 * other parts of SGML can reuse it later.
 *
 *   dc  x y r lineColor [fl fillColor] ed                 circle
 *   dr  x1 y1 x2 y2 lineColor [fl fillColor] ed           rectangle
 *   dl  x1 y1 x2 y2 ... lineColor [fl color] [cl] ed      line / polygon / path
 *   dtxt x y size color text with spaces ed               text
 *   de  x y rx ry lineColor [fl fillColor] ed             ellipse
 *   da  x y r startDeg endDeg lineColor ed                arc (0 = right, clockwise)
 *   di  x y w h source ed                                 image
 *
 * Colors: red blue green yellow white black orange purple transparent, #RGB,
 * #RGBA, #RRGGBB, #RRGGBBAA, and "current" (the color of whatever uses the drawing).
 *
 * API (window.vectorSGML):
 *   parse(src)                 -> { shapes, errors:[{line,message}] }
 *   toSVG(src|parsed, opts)    -> '<svg ...>...</svg>'
 *   shapesToSVG(shapes, opts)  -> inner SVG markup only
 *   drawCanvas(ctx, shapes, opts)  draws into a 2D context (the caller sets the transform)
 *   opts: { strokeWidth, current, width, height, viewBox, padding, onUpdate }
 */
(function(){
	'use strict';

	const CMDS=new Set(['dc','dr','dl','dtxt','de','da','di']);
	const NUM=/^[-+]?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?$/i;
	const NAMED={red:'#ff0000',blue:'#0000ff',green:'#008000',yellow:'#ffff00',white:'#ffffff',black:'#000000',orange:'#ffa500',purple:'#800080',
		gray:'#808080',grey:'#808080',pink:'#ffc0cb',cyan:'#00ffff',magenta:'#ff00ff',brown:'#a52a2a',lime:'#00ff00',navy:'#000080',teal:'#008080',silver:'#c0c0c0',gold:'#ffd700'};
	const HEX=/^#(?:[0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/i;

	function color(t){
		const l=String(t).toLowerCase();
		if(l==='transparent')return{css:'none',opacity:0,src:l};
		if(l==='current')return{css:'currentColor',opacity:1,src:l};
		if(NAMED[l])return{css:NAMED[l],opacity:1,src:l};
		if(HEX.test(t)){
			let h=t.slice(1);
			if(h.length<=4)h=h.split('').map(c=>c+c).join('');
			const op=h.length===8?Math.round(parseInt(h.slice(6),16)/255*1000)/1000:1;
			return{css:'#'+h.slice(0,6).toLowerCase(),opacity:op,src:t};
		}
		return null;
	}
	const isColor=t=>!!color(t);
	const isNum=t=>NUM.test(t||'');

	// Only plain paths and web or image data URLs are allowed as an image source.
	function safeSrc(s){
		s=String(s||'').trim();
		if(!s)return false;
		if(/^\s*(?:javascript|vbscript|file):/i.test(s))return false;
		if(/^data:/i.test(s))return /^data:image\/(?:png|jpe?g|gif|webp);/i.test(s);
		if(/^[a-z][a-z0-9+.-]*:/i.test(s))return /^https?:/i.test(s);
		return !/[<>"]/.test(s);
	}

	function parse(src){
		src=String(src==null?'':src);
		const toks=[],re=/\S+/g;let m;
		while((m=re.exec(src)))toks.push({t:m[0],s:m.index,e:m.index+m[0].length});
		const lineOf=pos=>src.slice(0,pos).split('\n').length;
		const shapes=[],errors=[];
		const isEd=t=>t.t.toLowerCase()==='ed';
		let i=0;
		while(i<toks.length){
			const head=toks[i],cmd=head.t.toLowerCase();
			const fail=msg=>errors.push({line:lineOf(head.s),message:msg});
			if(!CMDS.has(cmd)){
				fail('unknown command "'+head.t+'" (use dc, dr, dl, dtxt, de, da, di)');
				while(i<toks.length&&!isEd(toks[i]))i++;
				i++;continue;
			}
			let j=i+1;
			while(j<toks.length&&!isEd(toks[j])){
				if(cmd!=='dtxt'&&CMDS.has(toks[j].t.toLowerCase()))break;
				j++;
			}
			if(j>=toks.length||!isEd(toks[j])){
				fail('"'+cmd+'" is missing ed at the end');
				i=j;continue;
			}
			const args=toks.slice(i+1,j).map(x=>x.t);
			const raw=toks.slice(i+1,j);
			i=j+1;
			try{
				const s=build(cmd,args,raw,src);
				if(s)shapes.push(s);
			}catch(e){fail(cmd+': '+e.message);}
		}
		return{shapes,errors};
	}

	function need(args,n,usage){if(args.length<n)throw new Error('missing values, expected '+usage);}
	function num(args,k,name){
		if(!isNum(args[k]))throw new Error(name+' must be a number, got "'+(args[k]===undefined?'nothing':args[k])+'"');
		return +args[k];
	}
	function col(args,k,name){
		if(args[k]===undefined)throw new Error('missing '+name);
		const c=color(args[k]);
		if(!c)throw new Error(name+' "'+args[k]+'" is not a color (use a name, #RGB, #RRGGBB or #RRGGBBAA)');
		return c;
	}
	// optional "fl <color>" and "cl" after the line color
	function tail(args,from,allowClose,allowFill){
		const o={fill:null,close:false};
		for(let k=from;k<args.length;k++){
			const a=args[k].toLowerCase();
			if(a==='fl'){
				if(!allowFill)throw new Error('fl is not available here');
				if(args[k+1]===undefined||!isColor(args[k+1]))throw new Error('fl must be followed by a fill color');
				o.fill=color(args[++k]);
			}else if(a==='cl'){
				if(!allowClose)throw new Error('cl only works with dl');
				o.close=true;
			}else throw new Error('unexpected "'+args[k]+'"');
		}
		return o;
	}

	function build(cmd,a,raw,src){
		if(cmd==='dc'){
			need(a,4,'dc x y radius lineColor [fl color]');
			const r=num(a,2,'radius');if(r<0)throw new Error('radius cannot be negative');
			const t=tail(a,4,false,true);
			return{type:'circle',x:num(a,0,'x'),y:num(a,1,'y'),r,stroke:col(a,3,'lineColor'),fill:t.fill};
		}
		if(cmd==='dr'){
			need(a,5,'dr startX startY endX endY lineColor [fl color]');
			const x1=num(a,0,'startX'),y1=num(a,1,'startY'),x2=num(a,2,'endX'),y2=num(a,3,'endY');
			const t=tail(a,5,false,true);
			return{type:'rect',x:Math.min(x1,x2),y:Math.min(y1,y2),w:Math.abs(x2-x1),h:Math.abs(y2-y1),stroke:col(a,4,'lineColor'),fill:t.fill};
		}
		if(cmd==='dl'){
			let k=0;const nums=[];
			while(k<a.length&&isNum(a[k]))nums.push(+a[k++]);
			if(nums.length<4)throw new Error('needs at least two coordinate pairs (x1 y1 x2 y2)');
			if(nums.length%2)throw new Error('coordinates must come in x y pairs, got '+nums.length+' numbers');
			const stroke=col(a,k,'lineColor');
			const t=tail(a,k+1,true,true);
			const pts=[];for(let q=0;q<nums.length;q+=2)pts.push([nums[q],nums[q+1]]);
			return{type:'path',pts,stroke,fill:t.fill,closed:t.close||!!t.fill};
		}
		if(cmd==='dtxt'){
			need(a,5,'dtxt x y fontSize color text');
			const size=num(a,2,'fontSize');if(size<=0)throw new Error('fontSize must be above 0');
			const c=col(a,3,'color');
			const text=src.slice(raw[4].s,raw[raw.length-1].e);
			return{type:'text',x:num(a,0,'x'),y:num(a,1,'y'),size,fill:c,text};
		}
		if(cmd==='de'){
			need(a,5,'de x y radiusX radiusY lineColor [fl color]');
			const rx=num(a,2,'radiusX'),ry=num(a,3,'radiusY');
			if(rx<0||ry<0)throw new Error('radii cannot be negative');
			const t=tail(a,5,false,true);
			return{type:'ellipse',x:num(a,0,'x'),y:num(a,1,'y'),rx,ry,stroke:col(a,4,'lineColor'),fill:t.fill};
		}
		if(cmd==='da'){
			need(a,6,'da x y radius startAngle endAngle lineColor');
			const r=num(a,2,'radius');if(r<0)throw new Error('radius cannot be negative');
			const t=tail(a,6,false,false);
			return{type:'arc',x:num(a,0,'x'),y:num(a,1,'y'),r,a1:num(a,3,'startAngle'),a2:num(a,4,'endAngle'),stroke:col(a,5,'lineColor'),fill:t.fill};
		}
		if(cmd==='di'){
			need(a,5,'di x y width height source');
			const source=src.slice(raw[4].s,raw[raw.length-1].e);
			if(!safeSrc(source))throw new Error('image source is not allowed');
			return{type:'image',x:num(a,0,'x'),y:num(a,1,'y'),w:num(a,2,'width'),h:num(a,3,'height'),src:source};
		}
		return null;
	}

	/* ---------------- SVG ---------------- */

	const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
	const n=v=>String(+(+v).toFixed(4));

	function arcPoints(s){
		const a1=s.a1*Math.PI/180;let d=s.a2-s.a1;
		if(d<0)d=((d%360)+360)%360||360;
		const full=d>=360,a2=a1+d*Math.PI/180;
		return{x1:s.x+s.r*Math.cos(a1),y1:s.y+s.r*Math.sin(a1),x2:s.x+s.r*Math.cos(a2),y2:s.y+s.r*Math.sin(a2),large:d>180?1:0,full,mid:a1+Math.PI};
	}

	function shapeToSVG(s,o){
		const sw=o.strokeWidth==null?1:o.strokeWidth;
		const st=c=>c&&c.css!=='none'?' stroke="'+c.css+'"'+(c.opacity<1?' stroke-opacity="'+c.opacity+'"':'')+' stroke-width="'+n(sw)+'"':'';
		const fl=c=>!c||c.css==='none'?' fill="none"':' fill="'+c.css+'"'+(c.opacity<1?' fill-opacity="'+c.opacity+'"':'');
		const look=(stroke,fill)=>fl(fill)+st(stroke)+' stroke-linejoin="round" stroke-linecap="round"';
		switch(s.type){
			case'circle':return'<circle cx="'+n(s.x)+'" cy="'+n(s.y)+'" r="'+n(s.r)+'"'+look(s.stroke,s.fill)+'/>';
			case'rect':return'<rect x="'+n(s.x)+'" y="'+n(s.y)+'" width="'+n(s.w)+'" height="'+n(s.h)+'"'+look(s.stroke,s.fill)+'/>';
			case'ellipse':return'<ellipse cx="'+n(s.x)+'" cy="'+n(s.y)+'" rx="'+n(s.rx)+'" ry="'+n(s.ry)+'"'+look(s.stroke,s.fill)+'/>';
			case'path':return'<path d="'+s.pts.map((p,k)=>(k?'L':'M')+n(p[0])+' '+n(p[1])).join(' ')+(s.closed?' Z':'')+'"'+look(s.stroke,s.fill)+'/>';
			case'arc':{
				const p=arcPoints(s);let d;
				if(p.full){const mx=s.x+s.r*Math.cos(p.mid),my=s.y+s.r*Math.sin(p.mid);d='M'+n(p.x1)+' '+n(p.y1)+' A'+n(s.r)+' '+n(s.r)+' 0 1 1 '+n(mx)+' '+n(my)+' A'+n(s.r)+' '+n(s.r)+' 0 1 1 '+n(p.x1)+' '+n(p.y1);}
				else d='M'+n(p.x1)+' '+n(p.y1)+' A'+n(s.r)+' '+n(s.r)+' 0 '+p.large+' 1 '+n(p.x2)+' '+n(p.y2);
				return'<path d="'+d+'"'+look(s.stroke,null)+'/>';
			}
			case'text':return'<text x="'+n(s.x)+'" y="'+n(s.y)+'" font-size="'+n(s.size)+'"'+fl(s.fill)+' font-family="system-ui,sans-serif">'+esc(s.text)+'</text>';
			case'image':return'<image x="'+n(s.x)+'" y="'+n(s.y)+'" width="'+n(s.w)+'" height="'+n(s.h)+'" href="'+esc(s.src)+'" preserveAspectRatio="none"/>';
		}
		return'';
	}
	const shapesToSVG=(shapes,o)=>(shapes||[]).map(s=>shapeToSVG(s,o||{})).join('\n');

	function bounds(shapes){
		let a=Infinity,b=Infinity,c=-Infinity,d=-Infinity;
		const add=(x,y)=>{if(isFinite(x)&&isFinite(y)){a=Math.min(a,x);b=Math.min(b,y);c=Math.max(c,x);d=Math.max(d,y);}};
		shapes.forEach(s=>{
			if(s.type==='circle'||s.type==='arc'){add(s.x-s.r,s.y-s.r);add(s.x+s.r,s.y+s.r);}
			else if(s.type==='ellipse'){add(s.x-s.rx,s.y-s.ry);add(s.x+s.rx,s.y+s.ry);}
			else if(s.type==='rect'||s.type==='image'){add(s.x,s.y);add(s.x+s.w,s.y+s.h);}
			else if(s.type==='path')s.pts.forEach(p=>add(p[0],p[1]));
			else if(s.type==='text'){add(s.x,s.y-s.size);add(s.x+s.text.length*s.size*.6,s.y+s.size*.25);}
		});
		return a===Infinity?[0,0,100,100]:[a,b,c,d];
	}

	function toSVG(input,o){
		o=o||{};
		const p=typeof input==='string'?parse(input):input;
		const sw=o.strokeWidth==null?1:o.strokeWidth,pad=o.padding==null?sw+1:o.padding;
		let vb=o.viewBox;
		if(!vb){const b=bounds(p.shapes);vb=[b[0]-pad,b[1]-pad,b[2]-b[0]+pad*2,b[3]-b[1]+pad*2];}
		if(typeof vb==='string')vb=vb.split(/[\s,]+/).map(Number);
		return'<svg xmlns="http://www.w3.org/2000/svg" viewBox="'+vb.map(n).join(' ')+'"'+
			(o.width?' width="'+esc(o.width)+'"':'')+(o.height?' height="'+esc(o.height)+'"':'')+' role="img">\n'+
			shapesToSVG(p.shapes,o)+'\n</svg>';
	}

	/* ---------------- canvas ---------------- */

	const imgCache=new Map();
	function getImage(src,onUpdate){
		let e=imgCache.get(src);
		if(!e){
			const img=new Image();e={img,ok:false};
			img.onload=()=>{e.ok=true;if(onUpdate)onUpdate();};
			img.src=src;imgCache.set(src,e);
		}
		return e.ok?e.img:null;
	}

	function drawCanvas(ctx,shapes,o){
		o=o||{};
		const cur=o.current||'#000';
		(shapes||[]).forEach(s=>{
			ctx.save();
			ctx.lineWidth=o.strokeWidth==null?1:o.strokeWidth;
			ctx.lineJoin='round';ctx.lineCap='round';
			const paint=(stroke,fill)=>{
				if(fill&&fill.css!=='none'){ctx.globalAlpha=fill.opacity;ctx.fillStyle=fill.css==='currentColor'?cur:fill.css;ctx.fill();}
				if(stroke&&stroke.css!=='none'){ctx.globalAlpha=stroke.opacity;ctx.strokeStyle=stroke.css==='currentColor'?cur:stroke.css;ctx.stroke();}
			};
			ctx.beginPath();
			switch(s.type){
				case'circle':ctx.arc(s.x,s.y,s.r,0,Math.PI*2);paint(s.stroke,s.fill);break;
				case'rect':ctx.rect(s.x,s.y,s.w,s.h);paint(s.stroke,s.fill);break;
				case'ellipse':ctx.ellipse(s.x,s.y,s.rx,s.ry,0,0,Math.PI*2);paint(s.stroke,s.fill);break;
				case'path':s.pts.forEach((p,k)=>k?ctx.lineTo(p[0],p[1]):ctx.moveTo(p[0],p[1]));if(s.closed)ctx.closePath();paint(s.stroke,s.fill);break;
				case'arc':{
					let d=s.a2-s.a1;if(d<0)d=((d%360)+360)%360||360;
					const a1=s.a1*Math.PI/180;
					ctx.arc(s.x,s.y,s.r,a1,a1+Math.min(d,360)*Math.PI/180,false);paint(s.stroke,null);break;
				}
				case'text':{
					if(s.fill.css==='none')break;
					ctx.font=s.size+'px system-ui,sans-serif';ctx.textAlign='left';ctx.textBaseline='alphabetic';
					ctx.globalAlpha=s.fill.opacity;ctx.fillStyle=s.fill.css==='currentColor'?cur:s.fill.css;ctx.fillText(s.text,s.x,s.y);break;
				}
				case'image':{const img=getImage(s.src,o.onUpdate);if(img)ctx.drawImage(img,s.x,s.y,s.w,s.h);break;}
			}
			ctx.restore();
		});
	}

	window.vectorSGML={parse,toSVG,shapesToSVG,drawCanvas,isColor,version:1};
})();
