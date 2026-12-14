        function isSGMLEscapable(char){
            return "\\`,|[](){}<>".includes(char);
        }

        function decodeSGMLEscapes(str){
            if(!str)return'';
            let result='';

            for(let i=0;i<str.length;i++){
                const c=str[i];

                if(c==='\\'&&i+1<str.length&&isSGMLEscapable(str[i+1])){
                    result+=str[i+1];
                    i++;
                    continue;
                }

                result+=c;
            }

            return result;
        }

        let sgmlLiteralStore=[];
        let sgmlEscapedStore=[];

        function maskLiteralStrings(source){
            const text=String(source||'');
            let result='';
            let literal='';
            let inLiteral=false;

            const finishLiteral=()=>{
                const index=sgmlLiteralStore.length;
                sgmlLiteralStore.push(literal);
                result+=`\uE500SGMLLIT${index}\uE501`;
                literal='';
            };

            const maskEscaped=char=>{
                const index=sgmlEscapedStore.length;
                sgmlEscapedStore.push(char);
                result+=`\uE700SGMLESC${index}\uE701`;
            };

            for(let i=0;i<text.length;i++){
                const c=text[i];

                // JavaScript blocks are opaque to SGML's backtick-literal
                // masking. Their quotes, template strings, comments, and
                // markup must reach the JavaScript evaluator unchanged.
                if(!inLiteral&&c==='<'&&/^<js\b[^>]*>/i.test(text.slice(i))){
                    const opening=text.slice(i).match(/^<js\b[^>]*>/i);
                    const bodyStart=i+opening[0].length;
                    const closing=findJSClosingTag(text,bodyStart);
                    if(closing){
                        result+=text.slice(i,closing.end);
                        i=closing.end-1;
                        continue;
                    }
                }

                if(inLiteral){
                    if(c==='\\'&&i+1<text.length&&isSGMLEscapable(text[i+1])){
                        literal+=c+text[i+1];
                        i++;
                        continue;
                    }

                    if(c==='`'){
                        finishLiteral();
                        inLiteral=false;
                        continue;
                    }

                    literal+=c;
                    continue;
                }

                if(c==='\\'&&i+1<text.length&&isSGMLEscapable(text[i+1])){
                    maskEscaped(text[i+1]);
                    i++;
                    continue;
                }

                if(c==='`'){
                    inLiteral=true;
                    continue;
                }

                result+=c;
            }

            if(inLiteral)finishLiteral();
            return result;
        }

        function restoreLiteralHTML(str){
            return String(str||'').replace(
                /\uE500SGMLLIT(\d+)\uE501/g,
                (_,i)=>`<span class="sgml-question-literal">${escapeHTMLText(decodeSGMLEscapes(sgmlLiteralStore[Number(i)]||''))}</span>`
            );
        }

        function restoreEscapedHTML(str){
            return String(str||'').replace(
                /\uE700SGMLESC(\d+)\uE701/g,
                (_,i)=>escapeHTMLText(sgmlEscapedStore[Number(i)]||'')
            );
        }

        function extractTrueText(rawStr,{stripMarkup=true}={}){
            if(rawStr===undefined||rawStr===null)return'';

            const literalTokens=[];
            const escapedTokens=[];
            let str=String(rawStr);

            str=str.replace(
                /\uE500SGMLLIT(\d+)\uE501/g,
                (_,i)=>{
                    const token=`\uE600SGMLCMP${literalTokens.length}\uE601`;
                    literalTokens.push(sgmlLiteralStore[Number(i)]||'');
                    return token;
                }
            );

            str=str.replace(
                /\uE700SGMLESC(\d+)\uE701/g,
                (_,i)=>{
                    const token=`\uE800SGMLCMP${escapedTokens.length}\uE801`;
                    escapedTokens.push(sgmlEscapedStore[Number(i)]||'');
                    return token;
                }
            );

            if(stripMarkup){
                str=str
                    .replace(/<st\b[^>]*>/gi,'')
                    .replace(/<\/st>/gi,'')
                    .replace(/<([a-z][a-z0-9:-]*)\b[^>]*>([\s\S]*?)<\/\1>/gi,'$2')
                    .replace(/<\/?[a-z][a-z0-9:-]*\s*\/?>/gi,match=>{
                        const name=(match.match(/^<\/?([a-z][a-z0-9:-]*)/i)||[])[1]||'';
                        return /^br$/i.test(name)||/^hr$/i.test(name)?'':match;
                    });
            }

            str=str.replace(
                /\uE600SGMLCMP(\d+)\uE601/g,
                (_,i)=>decodeSGMLEscapes(literalTokens[Number(i)]||'')
            );

            str=str.replace(
                /\uE800SGMLCMP(\d+)\uE801/g,
                (_,i)=>escapedTokens[Number(i)]||''
            );

            str=decodeSGMLEscapes(str);
            str=str.replace(/[*_~`#]/g,'');
            return str.trim();
        }

		function splitByChar(str,charToSplit){
			if(!str)return[];

			const result=[];
			let current='';
			let depth=0;
			let inBackticks=false;

			for(let i=0;i<str.length;i++){
				const c=str[i];

				if(c==='\\'&&i+1<str.length&&isSGMLEscapable(str[i+1])){
					current+=c+str[i+1];
					i++;
					continue;
				}

				if(c==='`'){
					inBackticks=!inBackticks;
					current+=c;
					continue;
				}

				if(!inBackticks){
					if(c==='<'||c==='['||c==='('||c==='{')depth++;
					else if(c==='>'||c===']'||c===')'||c==='}')depth--;

					if(c===charToSplit&&depth===0){
						result.push(current.trim());
						current='';
						continue;
					}
				}

				current+=c;
			}

			if(current.trim())result.push(current.trim());
			return result;
		}

		function extractBalanced(text,startIdx,openChar,closeChar){
			let count=0;
			let content='';
			let inBackticks=false;

			for(let i=startIdx;i<text.length;i++){
				const c=text[i];

				if(c==='\\'&&i+1<text.length&&isSGMLEscapable(text[i+1])){
					content+=c+text[i+1];
					i++;
					continue;
				}

				if(c==='`'){
					inBackticks=!inBackticks;
					content+=c;
					continue;
				}

				if(inBackticks){
					content+=c;
					continue;
				}

				if(c===openChar){
					count++;
					if(count===1)continue;
				}

				if(c===closeChar){
					count--;
					if(count===0)return{content,nextIdx:i+1};
				}

				if(count>0)content+=c;
			}

			return null;
		}

		function findTagStart(source,tag,from=0){
			// Attribute values may contain markup (for example an inline SVG in a
			// notebox icon). Find the tag name first, then scan to its closing > while
			// respecting quoted values so a > inside the value cannot truncate it.
			const re=new RegExp(`<${tag}\\b`,`gi`);
			re.lastIndex=from;
			let match;
			while((match=re.exec(source))!==null){
				let quote='';
				let escaped=false;
				for(let i=re.lastIndex;i<source.length;i++){
					const char=source[i];
					if(quote){
						if(escaped){escaped=false;continue;}
						if(char==='\\'){escaped=true;continue;}
						if(char===quote)quote='';
						continue;
					}
					if(char==='\"'||char==="'"){quote=char;continue;}
					if(char==='>'){
						const end=i+1;
						return{index:match.index,end,open:source.slice(match.index,end)};
					}
				}
			}
			return null;
		}

        // Locate </js> only when it is JavaScript syntax rather than text
        // inside a quoted string, template literal, or comment.
        function findJSClosingTag(source,startIndex){
            let quote='';
            let escaped=false;
            let lineComment=false;
            let blockComment=false;
            let canStartRegex=true;
            const regexPrefixKeywords=new Set([
                'await','case','delete','do','else','in','instanceof','of','return',
                'throw','typeof','void','yield'
            ]);

            for(let i=startIndex;i<source.length;i++){
                const c=source[i];
                const next=source[i+1];

                if(lineComment){
                    if(c==='\n'||c==='\r')lineComment=false;
                    continue;
                }

                if(blockComment){
                    if(c==='*'&&next==='/'){
                        blockComment=false;
                        i++;
                    }
                    continue;
                }

                if(quote){
                    if(escaped){
                        escaped=false;
                        continue;
                    }
                    if(c==='\\'){
                        escaped=true;
                        continue;
                    }
                    if(c===quote){
                        quote='';
                        canStartRegex=false;
                    }
                    continue;
                }

                if(c==='/'&&next==='/'){
                    lineComment=true;
                    i++;
                    continue;
                }
                if(c==='/'&&next==='*'){
                    blockComment=true;
                    i++;
                    continue;
                }

                // A slash starts a regular-expression literal where an
                // expression may begin. Ignore quotes and tag-like text in
                // the regex body, including character classes.
                if(c==='/'&&canStartRegex){
                    let inCharacterClass=false;
                    let regexEscaped=false;
                    let closed=false;
                    for(let j=i+1;j<source.length;j++){
                        const regexChar=source[j];
                        if(regexEscaped){
                            regexEscaped=false;
                            continue;
                        }
                        if(regexChar==='\\'){
                            regexEscaped=true;
                            continue;
                        }
                        if(regexChar==='['&&!inCharacterClass){
                            inCharacterClass=true;
                            continue;
                        }
                        if(regexChar===']'&&inCharacterClass){
                            inCharacterClass=false;
                            continue;
                        }
                        if(regexChar==='/'&&!inCharacterClass){
                            i=j;
                            while(/[a-z]/i.test(source[i+1]||''))i++;
                            closed=true;
                            break;
                        }
                        if(regexChar==='\n'||regexChar==='\r')break;
                    }
                    if(closed){
                        canStartRegex=false;
                        continue;
                    }
                }

                if(c==='"'||c==="'"||c==='`'){
                    quote=c;
                    continue;
                }

                if(c==='<'&&/^<\/js\s*>/i.test(source.slice(i))){
                    const closing=source.slice(i).match(/^<\/js\s*>/i);
                    return{index:i,end:i+closing[0].length};
                }

                if(/[a-z_$]/i.test(c)){
                    const word=source.slice(i).match(/^[a-z_$][\w$]*/i)[0];
                    i+=word.length-1;
                    canStartRegex=regexPrefixKeywords.has(word.toLowerCase());
                    continue;
                }
                if(/[0-9]/.test(c)){
                    while(/[\w.]/.test(source[i+1]||''))i++;
                    canStartRegex=false;
                    continue;
                }
                if(/\s/.test(c))continue;

                canStartRegex=!(c===')'||c===']'||c==='.'||c==='+'&&next==='+'||c==='-'&&next==='-');
            }

            return null;
        }

        function findICBFenceEnd(source,startIndex){
            if(startIndex!==0&&source[startIndex-1]!=='\n')return null;

            const opening=source.slice(startIndex).match(/^~~~([^\r\n~][^\r\n]*)\r?\n/);
            if(!opening)return null;

            const bodyStart=startIndex+opening[0].length;
            const closingRegex=/^~~~[ \t]*(?=\r?$)/gm;
            closingRegex.lastIndex=bodyStart;
            const closing=closingRegex.exec(source);
            return closing?closing.index+closing[0].length:null;
        }

        // Find a real JS block while respecting SGML backtick literals and
        // ICB fences. ICB contents are extracted into their own iframe before
        // normal SGML rendering, so JavaScript inside an ICB must stay there.
        function findNextJSBlock(source,fromIndex=0){
            let inLiteral=false;

            for(let i=0;i<source.length;i++){
                const c=source[i];

                if(c==='\\'&&i+1<source.length&&isSGMLEscapable(source[i+1])){
                    i++;
                    continue;
                }

                if(!inLiteral&&c==='~'&&source.slice(i,i+3)==='~~~'){
                    const fenceEnd=findICBFenceEnd(source,i);
                    if(fenceEnd!==null){
                        i=fenceEnd-1;
                        continue;
                    }
                }

                if(!inLiteral&&c==='<'&&/^<js\b[^>]*>/i.test(source.slice(i))){
                    const opening=source.slice(i).match(/^<js\b[^>]*>/i);
                    const closing=findJSClosingTag(source,i+opening[0].length);
                    if(closing){
                        if(i>=fromIndex){
                            return{
                                index:i,
                                bodyStart:i+opening[0].length,
                                closeIndex:closing.index,
                                end:closing.end
                            };
                        }
                        i=closing.end-1;
                        continue;
                    }
                }

                if(c==='`')inLiteral=!inLiteral;
            }

            return null;
        }

		function findMatchingTag(source,tag,startIndex,allowNested=true){
			const tokenRegex=new RegExp(`</?${tag}\\b[^>]*>`,`gi`);
			tokenRegex.lastIndex=startIndex;

			let depth=1;
			let match;

			while((match=tokenRegex.exec(source))!==null){
				const token=match[0];

				if(/^<\//.test(token)){
					depth--;

					if(depth===0){
						return{
							content:source.slice(startIndex,match.index),
							end:tokenRegex.lastIndex
						};
					}
				}else if(allowNested){
					depth++;
				}
			}

			return null;
		}

		function extractChildren(source,tag,allowNested=false){
			const children=[];
			const spans=[];
			let pos=0;

			while(pos<source.length){
				const found=findTagStart(source,tag,pos);

				if(!found)break;

				const matched=findMatchingTag(
					source,
					tag,
					found.end,
					allowNested
				);

				if(!matched)break;

				children.push({
					open:found.open,
					content:matched.content,
					start:found.index,
					end:matched.end
				});

				spans.push({
					start:found.index,
					end:matched.end
				});

				pos=matched.end;
			}

			return{children,spans};
		}

		function removeSpans(source,spans){
			if(!spans.length)return source;

			let result='';
			let cursor=0;

			spans
				.sort((a,b)=>a.start-b.start)
				.forEach(span=>{
					result+=source.slice(cursor,span.start);
					result+='\n';
					cursor=span.end;
				});

			result+=source.slice(cursor);
			return result;
		}

		function extractICBBlocks(inputStr){
			const blocks=[];

			if(!inputStr){
				return{processedText:'',blocks};
			}

			const regex=/^~~~([^\r\n~][^\r\n]*)\r?\n([\s\S]*?)^~~~[ 	]*(?=\r?$|\n)/gm;

			const processedText=String(inputStr).replace(
				regex,
				(match,name,content)=>{
					const index=blocks.length;

					blocks.push({
						name:String(name||'ICB').trim()||'ICB',
						content:String(content||'')
					});

					return`\uE100SGMLICB${index}\uE101`;
				}
			);

			return{processedText,blocks};
		}

		function buildICBDocument(content){
			const baseHref=escapeHTMLAttribute(location.href);
			const source=String(content||'');
			const trimmed=source.trim();

			if(/^<!doctype\s+html/i.test(trimmed)||/<html\b/i.test(trimmed)){
				return source;
			}

			return`<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1.0">
<base href="${baseHref}">
<style>
html,body{margin:0;padding:0;min-width:0;min-height:100%;width:100%;box-sizing:border-box}
body{overflow:auto;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Helvetica,Arial,sans-serif}
*,*::before,*::after{box-sizing:border-box}
img,video,canvas,svg{max-width:none}
table{max-width:none}
</style>
</head>
<body>${source}</body>
</html>`;
		}

		function setupICB(){
			const slots=document.querySelectorAll('.sgml-icb-slot');

			slots.forEach(slot=>{
				const index=Number(slot.dataset.icbIndex);
				const block=window.__sgmlICBBlocks&&window.__sgmlICBBlocks[index];

				if(!block)return;

				const container=document.createElement('div');
				container.className='sgml-icb';
				container.style.height='320px';

				const header=document.createElement('div');
				header.className='sgml-icb-header';
				header.textContent=block.name;
				header.title=block.name;

				const content=document.createElement('div');
				content.className='sgml-icb-content';

				const iframe=document.createElement('iframe');
				iframe.setAttribute('sandbox','allow-scripts');
				iframe.setAttribute('title',`${block.name} isolated container`);
				iframe.setAttribute('loading','lazy');
				iframe.srcdoc=buildICBDocument(block.content);

				content.appendChild(iframe);

				const footer=document.createElement('div');
				footer.className='sgml-icb-footer';
				footer.setAttribute('aria-label','Resize isolated container');
				footer.title='Drag to resize';

				container.appendChild(header);
				container.appendChild(content);
				container.appendChild(footer);
				slot.replaceWith(container);

				let dragging=false;
				let startY=0;
				let startHeight=320;
				let pointerId=null;

				const getMaxHeight=()=>Math.max(160,window.innerHeight-32);

				const onPointerMove=event=>{
					if(!dragging)return;
					if(pointerId!==null&&event.pointerId!==pointerId)return;

					const delta=event.clientY-startY;
					const newHeight=Math.max(
						160,
						Math.min(getMaxHeight(),startHeight+delta)
					);

					container.style.height=`${newHeight}px`;
				};

				const endDrag=event=>{
					if(pointerId!==null&&event.pointerId!==pointerId)return;

					dragging=false;
					footer.classList.remove('dragging');

					if(footer.hasPointerCapture&&pointerId!==null&&footer.hasPointerCapture(pointerId)){
						footer.releasePointerCapture(pointerId);
					}

					pointerId=null;

					window.removeEventListener('pointermove',onPointerMove);
					window.removeEventListener('pointerup',endDrag);
					window.removeEventListener('pointercancel',endDrag);
				};

				footer.addEventListener('pointerdown',event=>{
					event.preventDefault();

					dragging=true;
					startY=event.clientY;
					startHeight=container.getBoundingClientRect().height;
					pointerId=event.pointerId;
					footer.classList.add('dragging');

					if(footer.setPointerCapture){
						try{footer.setPointerCapture(event.pointerId)}catch(_){}
					}

					window.addEventListener('pointermove',onPointerMove);
					window.addEventListener('pointerup',endDrag);
					window.addEventListener('pointercancel',endDrag);
				});
			});
		}

		function renderST(str){
			if(!str)return'';

			return String(str)
				.replace(/<st\s+([^>]*?)>/gi,(match,attributes)=>{
					const rules=[];
					const attributePattern=/([a-z][a-z0-9_-]*)\s*:\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/gi;
					const aliases={
						col:'color',
						bg:'background-color',
						fontSize:'font-size',
						fontFamily:'font-family'
					};
					let item;

					while((item=attributePattern.exec(attributes))!==null){
						const key=item[1];
						let property=aliases[key]||key.replace(/[A-Z]/g,letter=>`-${letter.toLowerCase()}`).toLowerCase();
						const value=(item[2]??item[3]??item[4]??'').trim();
						if(!/^[a-z][a-z0-9-]*$/.test(property)||!value||/[;{}<>]/.test(value))continue;
						rules.push(`${property}:${value}`);
					}

					return`<span${rules.length?` style="${escapeHTMLAttribute(rules.join(';'))}"`:''}>`;
				})
				.replace(/<\/st>/gi,'</span>');
		}

		function escapeHTMLAttribute(str){
			return String(str)
				.replace(/&/g,'&amp;')
				.replace(/"/g,'&quot;')
				.replace(/</g,'&lt;')
				.replace(/>/g,'&gt;');
		}

		function escapeHTMLText(str){
			return String(str)
				.replace(/&/g,'&amp;')
				.replace(/</g,'&lt;')
				.replace(/>/g,'&gt;')
				.replace(/"/g,'&quot;');
		}

		function sanitizeSGMLColor(value){
			const color=String(value||'').trim();
			if(!color)return'';
			if(typeof CSS!=='undefined'&&CSS.supports&&CSS.supports('color',color))return color;
			return /^#(?:[0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/i.test(color)?color:'';
		}

		function extractInlineSGMLComponents(source){
			const components=[];
			let result='';
			let cursor=0;

			while(cursor<source.length){
				const candidates=['ref','badge','x','dictDef','dictWord']
					.map(type=>({type,found:findTagStart(source,type,cursor)}))
					.filter(item=>item.found)
					.sort((a,b)=>a.found.index-b.found.index);
				const next=candidates[0];
				if(!next)break;

				const {type,found}=next;
				let component;
				let end=found.end;

				if(type==='ref'&&/\/\s*>$/.test(found.open)){
					component={type:'ref-target',id:getAttributeFromTag(found.open,'id')};
				}else{
					const matched=findMatchingTag(source,type,found.end,true);
					if(!matched){
						result+=source.slice(cursor,found.end);
						cursor=found.end;
						continue;
					}
					end=matched.end;
					const mappedType=type==='ref'?'ref-link':type==='badge'?'badge':type==='x'?'x-mark':type==='dictDef'?'dict-definition':'dict-word';
					component={
						type:mappedType,
						id:type==='ref'?getAttributeFromTag(found.open,'id'):'',
						open:found.open,
						content:matched.content
					};
				}

				result+=source.slice(cursor,found.index);
				const index=components.length;
				components.push(component);
				result+=`\uE000SGMLINLINECOMP${index}\uE001`;
				cursor=end;
			}

			return{source:result+source.slice(cursor),components};
		}

		function maskSGMLIconTags(source,savedIcons){
			const comments=[];
			let text=String(source||'').replace(/<!--[\s\S]*?-->/g,comment=>{
				const index=comments.push(comment)-1;
				return `\uE099SGMLICONCOMMENT${index}\uE09A`;
			});

			let inFence=false;
			let fenceCharacter='';
			let fenceLength=0;
			text=text.split('\n').map(line=>{
				const marker=/^\s*(`{3,}|~{3,})/.exec(line);
				if(inFence){
					if(marker&&marker[1][0]===fenceCharacter&&marker[1].length>=fenceLength){
						inFence=false;
						fenceCharacter='';
						fenceLength=0;
					}
					return line;
				}
				if(marker){
					inFence=true;
					fenceCharacter=marker[1][0];
					fenceLength=marker[1].length;
					return line;
				}
				return line.replace(/<ico([a-z][a-z0-9-]*)\b([^<>]*?)\s*\/\s*>/gi,(match,name,attributes)=>{
					if(typeof window.renderSGMLIcon!=='function')return match;
					const svg=window.renderSGMLIcon(name,attributes);
					if(!svg)return match;
					const index=savedIcons.push(svg)-1;
					return `\uE000SGMLICON${index}\uE001`;
				});
			}).join('\n');
			return {source:text,comments};
		}

		function renderMarkdown(mdText,{inline=false}={}){
			if(mdText===undefined||mdText===null)return'';

			const savedST=[];
			const savedArrows=[];
			const savedIcons=[];
			let source=maskLiteralStrings(String(mdText));
			const iconResult=maskSGMLIconTags(source,savedIcons);
			source=iconResult.source;

			const inlineResult=extractInlineSGMLComponents(source);
			source=inlineResult.source;

			source=source.replace(/<arrow\b([^>]*)\/?>(?:<\/arrow\s*>)?/gi,(match,attributes)=>{
				const tag=`<arrow ${attributes}>`;
				const target=getAttributeFromTag(tag,'target').trim();
				if(!target)return'';
				const head=getAttributeFromTag(tag,'head').trim().toLowerCase();
				const color=sanitizeSGMLColor(getAttributeFromTag(tag,'col'));
				const rawDirection=getAttributeFromTag(tag,'dir').trim();
				const parsedDirection=rawDirection===''?null:Number(rawDirection);
				const dir=Number.isFinite(parsedDirection)?((parsedDirection%360)+360)%360:null;
				const index=savedArrows.length;
				savedArrows.push({target,head:head==='arrow'||head==='dot'?head:'',color,dir});
				return`\uE000SGMLARROW${index}\uE001`;
			});
			source=source.replace(/<\/arrow\s*>/gi,'');

			source=source.replace(
				/<st\b[^>]*>|<\/st>/gi,
				tag=>{
					const id=savedST.length;
					savedST.push(tag);
					return`\uE000SGMLST${id}\uE001`;
				}
			);

			let result=inline
				?marked.parseInline(source,{gfm:true,breaks:true})
				:marked.parse(source,{gfm:true,breaks:true});

			result=result.replace(/\uE000SGMLST(\d+)\uE001/g,(_,i)=>savedST[Number(i)]||'');

			result=result.replace(/\uE000SGMLINLINECOMP(\d+)\uE001/g,(_,i)=>{
				const component=inlineResult.components[Number(i)];
				if(!component)return'';
				if(component.type==='ref-target'){
					return`<a id="${escapeHTMLAttribute(component.id)}" class="sgml-ref"></a>`;
				}
				if(component.type==='ref-link'){
					return`<a href="#${escapeHTMLAttribute(component.id)}" class="sgml-ref">${renderMarkdown(component.content,{inline:true})}</a>`;
				}
				if(component.type==='badge'){
					const attrs=parseComponentAttributes(component.open);
					const styles=[];
					const color=sanitizeSGMLColor(attrs.col);
					const background=sanitizeSGMLColor(attrs.bg);
					if(color)styles.push(`color:${color}`);
					if(background)styles.push(`background-color:${background}`);
					return`<span class="sgml-badge"${styles.length?` style="${escapeHTMLAttribute(styles.join(';'))}"`:''}>${renderMarkdown(component.content,{inline:true})}</span>`;
				}
				if(component.type==='x-mark'){
					const color=sanitizeSGMLColor(parseComponentAttributes(component.open).col)||'#c62828';
					return`<span class="sgml-x-mark" style="--sgml-x-color:${escapeHTMLAttribute(color)}"><span class="sgml-x-content">${renderMarkdown(component.content,{inline:true})}</span><svg class="sgml-x-pencil" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true" focusable="false"><path class="sgml-x-crayon-base" d="M 2 8 C 9 13, 16 23, 26 31 C 37 40, 46 49, 57 60 C 69 72, 84 87, 98 96"/><path class="sgml-x-crayon-texture" d="M 4 5 C 13 15, 18 24, 28 32 C 39 42, 48 52, 59 62 C 72 75, 86 88, 96 94"/><path class="sgml-x-crayon-base" d="M 97 4 C 88 12, 79 24, 69 34 C 59 44, 49 56, 38 67 C 27 79, 14 90, 3 98"/><path class="sgml-x-crayon-texture" d="M 95 7 C 86 14, 78 25, 67 36 C 57 47, 47 58, 36 69 C 24 82, 13 91, 5 96"/><path class="sgml-x-crayon-grain" d="M 8 11 C 27 31, 41 43, 61 63 C 76 78, 87 88, 94 94 M 92 10 C 73 29, 58 45, 39 65 C 24 81, 13 89, 7 94"/></svg></span>`;
				}
				if(component.type==='dict-definition'||component.type==='dict-word'){
					return buildDictionaryInlineHTML(component);
				}
				return'';
			});

			result=result.replace(/\uE000SGMLARROW(\d+)\uE001/g,(_,i)=>{
				const arrow=savedArrows[Number(i)];
				if(!arrow)return'';
				return`<span class="sgml-arrow-point" data-target="${escapeHTMLAttribute(arrow.target)}" data-head="${escapeHTMLAttribute(arrow.head)}" data-col="${escapeHTMLAttribute(arrow.color)}" data-dir="${arrow.dir===null?'':arrow.dir}" aria-hidden="true"></span>`;
			});

			result=result.replace(/\uE000SGMLICON(\d+)\uE001/g,(_,i)=>savedIcons[Number(i)]||'');
			result=result.replace(/\uE099SGMLICONCOMMENT(\d+)\uE09A/g,(_,i)=>iconResult.comments[Number(i)]||'');
			result=restoreLiteralHTML(result);
			result=restoreEscapedHTML(result);
			return renderST(result);
		}

		function setupArrowConnections(root){
			const output=root instanceof Element?root:document.getElementById('sgml-output');
			if(!output)return;
			if(typeof output.__sgmlArrowCleanup==='function')output.__sgmlArrowCleanup();

			const oldLayer=output.querySelector(':scope > .sgml-arrow-layer');
			if(oldLayer)oldLayer.remove();

			const points=[...output.querySelectorAll('.sgml-arrow-point[data-target]')];
			if(points.length<2)return;

			if(getComputedStyle(output).position==='static')output.style.position='relative';

			const svgNS='http://www.w3.org/2000/svg';
			const layer=document.createElementNS(svgNS,'svg');
			layer.setAttribute('class','sgml-arrow-layer');
			layer.setAttribute('aria-hidden','true');
			output.appendChild(layer);

			const draw=()=>{
				if(!layer.isConnected)return;
				const outputRect=output.getBoundingClientRect();
				const width=Math.max(output.clientWidth,output.scrollWidth,1);
				const height=Math.max(output.scrollHeight,output.clientHeight,1);
				layer.setAttribute('width',width);
				layer.setAttribute('height',height);
				layer.setAttribute('viewBox',`0 0 ${width} ${height}`);
				layer.replaceChildren();

				const groups=new Map();
				points.forEach(point=>{
					const target=point.dataset.target;
					if(!groups.has(target))groups.set(target,[]);
					groups.get(target).push(point);
				});

				const directionVector=degrees=>{
					const angle=(degrees-90)*Math.PI/180;
					return{x:Math.cos(angle),y:Math.sin(angle)};
				};

				const pointPosition=element=>{
					const rect=element.getBoundingClientRect();
					const point={
						x:rect.left-outputRect.left+output.scrollLeft,
						y:rect.top-outputRect.top+output.scrollTop+Math.max(rect.height/2,1)
					};
					const rawDirection=element.dataset.dir;
					if(rawDirection==='')return point;
					const direction=Number(rawDirection);
					if(!Number.isFinite(direction))return point;
					const vector=directionVector(direction);
					const offset=Math.max(12,Math.min(20,rect.height*.85));
					return{x:point.x+vector.x*offset,y:point.y+vector.y*offset};
				};

				const makePath=(tag,attrs)=>{
					const node=document.createElementNS(svgNS,tag);
					Object.entries(attrs).forEach(([key,value])=>node.setAttribute(key,String(value)));
					layer.appendChild(node);
					return node;
				};

				const curveBetween=(a,b,fromDir,toDir)=>{
					const dx=b.x-a.x;
					const dy=b.y-a.y;
					const distance=Math.max(1,Math.hypot(dx,dy));
					const chord={x:dx/distance,y:dy/distance};

					// dir describes where an arrowhead points, not where the connector
					// should come from. Therefore the path leaves a start marker in the
					// opposite direction and arrives at an end marker along its dir.
					if(fromDir!==null||toDir!==null){
						const fromVector=fromDir===null?null:directionVector(fromDir);
						const toVector=toDir===null?null:directionVector(toDir);
						const startTangent=fromVector?{x:-fromVector.x,y:-fromVector.y}:chord;
						const endTangent=toVector||chord;
						const dot=(u,v)=>u.x*v.x+u.y*v.y;
						const startMismatch=!!fromVector&&dot(startTangent,chord)<.2;
						const endMismatch=!!toVector&&dot(endTangent,chord)<.2;
						const needsDetour=startMismatch||endMismatch;

						let normal;
						let availableSideSpace=Infinity;
						if(needsDetour){
							// When the other marker is on the side the head points toward,
							// route around the marker instead of drawing through its head.
							// Choose the side with more room in the containing render area.
							const roomLeft=Math.min(a.x,b.x);
							const roomRight=Math.max(0,width-Math.max(a.x,b.x));
							let side=roomLeft===roomRight?((a.x+b.x)/2>width/2?-1:1):(roomLeft>roomRight?-1:1);
							availableSideSpace=side<0?roomLeft:roomRight;
							normal={x:side,y:0};
						}else{
							const supplied=[fromVector,toVector].filter(Boolean);
							let preferred={x:0,y:-1};
							if(supplied.length){
								const sum=supplied.reduce((value,vector)=>({x:value.x+vector.x,y:value.y+vector.y}),{x:0,y:0});
								const length=Math.hypot(sum.x,sum.y);
								if(length>.15)preferred={x:sum.x/length,y:sum.y/length};
							}
							const projection=dot(preferred,chord);
							normal={x:preferred.x-chord.x*projection,y:preferred.y-chord.y*projection};
							const length=Math.hypot(normal.x,normal.y);
							if(length<.18){
								const side=(a.x+b.x)/2<width/2?-1:1;
								normal=Math.abs(dx)>=Math.abs(dy)?{x:0,y:-1}:{x:side,y:0};
							}else normal={x:normal.x/length,y:normal.y/length};
						}

						const requestedLift=Math.min(112,Math.max(48,distance*.24+28));
						const lift=needsDetour
							?Math.min(requestedLift,Math.max(18,availableSideSpace-10))
							:Math.min(88,Math.max(24,distance*.17+18));
						const middle={x:(a.x+b.x)/2+normal.x*lift,y:(a.y+b.y)/2+normal.y*lift};
						const handle=Math.min(82,Math.max(22,distance*.22+14));
						const middleHandle=Math.min(64,Math.max(18,distance*.16+12));
						const c1={x:a.x+startTangent.x*handle,y:a.y+startTangent.y*handle};
						const c2={x:middle.x-chord.x*middleHandle,y:middle.y-chord.y*middleHandle};
						const c3={x:middle.x+chord.x*middleHandle,y:middle.y+chord.y*middleHandle};
						const c4={x:b.x-endTangent.x*handle,y:b.y-endTangent.y*handle};
						const format=(point,ox=0,oy=0)=>`${point.x+ox} ${point.y+oy}`;
						const d=`M ${format(a)} C ${format(c1)}, ${format(c2)}, ${format(middle)} C ${format(c3)}, ${format(c4)}, ${format(b)}`;
						const echo=`M ${format(a,1.1,1.1)} C ${format(c1,2.2,-1.4)}, ${format(c2,-1.8,1.6)}, ${format(middle,1.2,.8)} C ${format(c3,-1.1,1.5)}, ${format(c4,1.6,-1.2)}, ${format(b,-1,1.2)}`;
						return{d,echo,c1,c2:c4};
					}

					// Keep the original soft arch when neither endpoint specifies a
					// direction. Direction-aware paths use constrained tangents above.
					let preferred={x:0,y:-1};
					if(Math.abs(dy)>54&&Math.abs(dy)>Math.abs(dx)*.42){
						preferred={x:(a.x+b.x)/2<width/2?-1:1,y:0};
					}
					const projection=preferred.x*chord.x+preferred.y*chord.y;
					let normal={x:preferred.x-chord.x*projection,y:preferred.y-chord.y*projection};
					let normalLength=Math.hypot(normal.x,normal.y);
					if(normalLength<.18){
						normal=Math.abs(dx)>=Math.abs(dy)?{x:0,y:-1}:{x:(a.x+b.x)/2<width/2?-1:1,y:0};
						normalLength=1;
					}
					normal={x:normal.x/normalLength,y:normal.y/normalLength};

					const lift=Math.min(88,Math.max(24,distance*.17+18));
					const c1={x:a.x+dx*.28+normal.x*lift,y:a.y+dy*.28+normal.y*lift};
					const c2={x:b.x-dx*.28+normal.x*lift,y:b.y-dy*.28+normal.y*lift};
					const d=`M ${a.x} ${a.y} C ${c1.x} ${c1.y}, ${c2.x} ${c2.y}, ${b.x} ${b.y}`;
					const echo=`M ${a.x+1.1} ${a.y+1.1} C ${c1.x+2.2} ${c1.y-1.4}, ${c2.x-1.8} ${c2.y+1.6}, ${b.x-1} ${b.y+1.2}`;
					return{d,echo,c1,c2};
				};

				const drawHead=(point,tip,angle,fallbackColor)=>{
					const head=point.dataset.head;
					const color=sanitizeSGMLColor(point.dataset.col)||fallbackColor;
					if(head==='dot'){
						makePath('circle',{cx:tip.x,cy:tip.y,r:3.1,fill:color,opacity:.95});
						return;
					}
					if(head!=='arrow')return;

					const size=10;
					const spread=.62;
					const left={x:tip.x-Math.cos(angle-spread)*size,y:tip.y-Math.sin(angle-spread)*size};
					const right={x:tip.x-Math.cos(angle+spread)*size,y:tip.y-Math.sin(angle+spread)*size};
					const midLeft={x:(left.x+tip.x)/2-1.2,y:(left.y+tip.y)/2+1.1};
					const midRight={x:(right.x+tip.x)/2+1.1,y:(right.y+tip.y)/2-1.0};
					const d=`M ${left.x} ${left.y} Q ${midLeft.x} ${midLeft.y} ${tip.x} ${tip.y} Q ${midRight.x} ${midRight.y} ${right.x} ${right.y}`;
					makePath('path',{d,fill:'none',stroke:color,'stroke-width':2.1,'stroke-linecap':'round','stroke-linejoin':'round'});
					makePath('path',{d:`M ${left.x+1.2} ${left.y-.8} Q ${midLeft.x+.5} ${midLeft.y-.5} ${tip.x-.5} ${tip.y+.6} Q ${midRight.x-.3} ${midRight.y+.6} ${right.x-.8} ${right.y+1}`,'fill':'none',stroke:color,'stroke-width':.75,'stroke-linecap':'round',opacity:.32});
				};

				groups.forEach(group=>{
					if(group.length<2)return;
					let remaining=[...group];
					let from=remaining.shift();

					while(remaining.length){
						const a=pointPosition(from);
						let nearestIndex=0;
						let nearestDistance=Infinity;
						remaining.forEach((candidate,index)=>{
							const b=pointPosition(candidate);
							const distance=Math.hypot(b.x-a.x,b.y-a.y);
							if(distance<nearestDistance){nearestDistance=distance;nearestIndex=index;}
						});

						const to=remaining.splice(nearestIndex,1)[0];
						const b=pointPosition(to);
						const color=sanitizeSGMLColor(from.dataset.col)||sanitizeSGMLColor(to.dataset.col)||'#555555';
						const fromDir=from.dataset.dir===''?null:Number(from.dataset.dir);
						const toDir=to.dataset.dir===''?null:Number(to.dataset.dir);
						const curve=curveBetween(a,b,fromDir,toDir);

						makePath('path',{d:curve.echo,fill:'none',stroke:color,'stroke-width':2.8,'stroke-linecap':'round',opacity:.2});
						makePath('path',{d:curve.d,fill:'none',stroke:color,'stroke-width':1.8,'stroke-linecap':'round','stroke-linejoin':'round'});

						const startAngle=fromDir===null?Math.atan2(a.y-curve.c1.y,a.x-curve.c1.x):(fromDir-90)*Math.PI/180;
						const endAngle=toDir===null?Math.atan2(b.y-curve.c2.y,b.x-curve.c2.x):(toDir-90)*Math.PI/180;
						drawHead(from,a,startAngle,color);
						drawHead(to,b,endAngle,color);
						from=to;
					}
				});
			};

			requestAnimationFrame(draw);
			window.addEventListener('resize',draw,{passive:true});
			let observer=null;
			if(typeof ResizeObserver!=='undefined'){
				observer=new ResizeObserver(()=>requestAnimationFrame(draw));
				observer.observe(output);
				points.forEach(point=>observer.observe(point));
			}
			const cleanup=()=>{
				window.removeEventListener('resize',draw);
				if(observer)observer.disconnect();
				if(layer.isConnected)layer.remove();
				if(output.__sgmlArrowCleanup===cleanup)delete output.__sgmlArrowCleanup;
				if(window.__sgmlArrowCleanup===cleanup)delete window.__sgmlArrowCleanup;
			};
			output.__sgmlArrowCleanup=cleanup;
			if(output.id==='sgml-output')window.__sgmlArrowCleanup=cleanup;
			output.querySelectorAll('img').forEach(img=>{
				if(!img.complete)img.addEventListener('load',()=>requestAnimationFrame(draw),{once:true});
			});
		}

		function buildQuestionUI(q){
			if(q.type==='choices')return buildChoicesHTML(q);
			if(q.type==='fillin')return buildFillinHTML(q);
			if(q.type==='enumeration')return buildEnumerationHTML(q);
			if(q.type==='connect')return buildConnectHTML(q);
			if(q.type==='flashcard')return buildFlashcardHTML(q);
			return'';
		}

		function parseQuestionBlocks(inputStr){
			const questions=[];
			let i=0;
			let output='';

			while(i<inputStr.length){
				const connectMatch=inputStr.slice(i).match(/^<connect\s*:\s*/i);
				const flashMatch=inputStr.slice(i).match(/^<flashcard\s*:?\s*/i);
				const normalMatch=inputStr.slice(i).match(/^<(Choices|Fillin|Enumeration):/i);

				if(connectMatch){
					try{
						const parsed=parseConnectAt(inputStr,i);
						if(parsed){
							const qId='sgmlq'+questionCounter++;
							questions.push({
								id:qId,
								type:'connect',
								questionRaw:parsed.question,
								left:parsed.left,
								right:parsed.right,
								answers:parsed.answers,
								attrs:parsed.attrs
							});
							output+=`\n\n%%QBLOCKTOKEN${qId}%%\n\n`;
							i=parsed.end;
							continue;
						}
					}catch(error){
						console.error('Connect parse error:',error);
					}
				}

				if(flashMatch){
					try{
						const parsed=parseFlashcardAt(inputStr,i);
						if(parsed){
							const qId='sgmlq'+questionCounter++;
							questions.push({
								id:qId,
								type:'flashcard',
								title:parsed.title,
								questions:parsed.questions,
								answers:parsed.answers,
								attrs:parsed.attrs
							});
							output+=`\n\n%%QBLOCKTOKEN${qId}%%\n\n`;
							i=parsed.end;
							continue;
						}
					}catch(error){
						console.error('Flashcard parse error:',error);
					}
				}

				if(normalMatch){
					const type=normalMatch[1];
					let cur=i+normalMatch[0].length;
					while(cur<inputStr.length&&/\s/.test(inputStr[cur]))cur++;

					if(inputStr[cur]==='('){
						const qRes=extractBalanced(inputStr,cur,'(',')');
						if(qRes){
							cur=qRes.nextIdx;
							while(cur<inputStr.length&&/\s/.test(inputStr[cur]))cur++;

							if(inputStr[cur]==='['){
								const aRes=extractBalanced(inputStr,cur,'[',']');
								if(aRes){
									cur=aRes.nextIdx;
									while(cur<inputStr.length&&/\s/.test(inputStr[cur]))cur++;

									if(inputStr[cur]==='{'){
										const cRes=extractBalanced(inputStr,cur,'{','}');
										if(cRes){
											cur=cRes.nextIdx;
											while(cur<inputStr.length&&/\s/.test(inputStr[cur]))cur++;

											if(inputStr[cur]==='>'){
												cur++;
												const qId='sgmlq'+questionCounter++;
												questions.push({
													id:qId,
													type:type.toLowerCase(),
													questionRaw:qRes.content,
													answersRaw:aRes.content,
													correctAndPropsRaw:cRes.content
												});
												output+=`\n\n%%QBLOCKTOKEN${qId}%%\n\n`;
												i=cur;
												continue;
											}
										}
									}
								}
							}
						}
					}
				}

				output+=inputStr[i];
				i++;
			}

			return{processedText:output,questions};
		}

		function parsePropsAndAnswers(correctAndPropsRaw,answersList){
			const result={
				props:{
					case:false,
					ignoreWhitespace:false,
					ignoreNewline:false,
					ignoreSpace:false,
					inorder:false,
					count:null,
					type:null
				},
				correctAnswers:[]
			};

			const segments=splitByChar(correctAndPropsRaw,'|');

			segments.forEach(seg=>{
				const propMatch=seg.match(/^([a-zA-Z]+)\s*:\s*(.+)$/);

				if(propMatch){
					const key=propMatch[1].toLowerCase();
					const val=propMatch[2].trim().toLowerCase();

					if(key==='case')result.props.case=val==='true';
					else if(key==='ignorewhitespace')result.props.ignoreWhitespace=val==='true';
					else if(key==='ignorenewline')result.props.ignoreNewline=val==='true';
					else if(key==='ignorespace')result.props.ignoreSpace=val==='true';
					else if(key==='inorder')result.props.inorder=val==='true';
					else if(key==='count')result.props.count=parseInt(val,10);
					else if(key==='type')result.props.type=val;
					else if(key==='order'&&val==='true')result.props.type='order';
				}else{
					const idxMatches=[...seg.matchAll(/\[idx:(\d+)\]/gi)];

					if(idxMatches.length){
						idxMatches.forEach(m=>{
							const idx=parseInt(m[1],10);
							if(answersList[idx]!==undefined)result.correctAnswers.push(answersList[idx]);
						});
					}else if(seg){
						result.correctAnswers.push(...splitByChar(seg,','));
					}
				}
			});

			if(result.correctAnswers.length===0&&answersList.length){
				result.correctAnswers=[...answersList];
			}

			return result;
		}

		function questionAnswersMatch(userAnswer,correctAnswer,props={}){
			const normalize=value=>{
				let text=String(value===undefined||value===null?'':value);
				if(props.ignoreWhitespace)text=text.replace(/\s+/g,'');
				else{
					if(props.ignoreNewline)text=text.replace(/[\r\n]/g,'');
					if(props.ignoreSpace)text=text.replace(/[ \t\f\v]/g,'');
				}
				if(!props.case)text=text.toLowerCase();
				return text;
			};
			return normalize(userAnswer)===normalize(correctAnswer);
		}

		function findOptionExplanationPipes(text){
			// Returns the positions of the first two syntax pipes in an option.
			// Backtick literals and \| escapes are already masked into tokens
			// before questions are parsed, so every "|" seen here is syntax.
			// Pipes inside an HTML/SGML tag (e.g. a style value) are ignored.
			const pipes=[];
			let inTag=false;
			for(let i=0;i<text.length;i++){
				const c=text[i];
				if(inTag){if(c==='>')inTag=false;continue;}
				if(c==='<'&&/[a-zA-Z\/]/.test(text[i+1]||'')){inTag=true;continue;}
				if(c==='|'){pipes.push(i);if(pipes.length===2)break;}
			}
			return pipes;
		}

		// "Central Processing Unit |why this is right|" -> text + explanation.
		// A lone, unclosed pipe is left untouched as ordinary text.
		function splitOptionExplanation(raw){
			const text=String(raw===undefined||raw===null?'':raw);
			const pipes=findOptionExplanationPipes(text);
			if(pipes.length<2)return{text:text.trim(),explanation:''};
			const before=text.slice(0,pipes[0]).trim();
			const after=text.slice(pipes[1]+1).trim();
			return{
				text:(before&&after)?before+' '+after:(before||after),
				explanation:text.slice(pipes[0]+1,pipes[1]).trim()
			};
		}

		// Comma-splits a [A, B, C] option list without breaking on commas (or
		// brackets) that sit inside an option's |explanation|.
		function splitOptionList(raw){
			const text=String(raw||'');
			const spans=[];
			let masked='';
			let cursor=0;
			while(cursor<text.length){
				const rest=text.slice(cursor);
				const pipes=findOptionExplanationPipes(rest);
				if(pipes.length<2){masked+=rest;break;}
				masked+=rest.slice(0,pipes[0]);
				masked+=`\uE900SGMLEXP${spans.length}\uE901`;
				spans.push(rest.slice(pipes[0],pipes[1]+1));
				cursor+=pipes[1]+1;
			}
			return splitByChar(masked,',').map(item=>
				item.replace(/\uE900SGMLEXP(\d+)\uE901/g,(_,i)=>spans[Number(i)]||'')
			);
		}

		// Options render full SGML/Markdown, but inline: a lone wrapping <p>
		// would add paragraph spacing inside the option label.
		function renderOptionText(source){
			const html=renderQuestionText(source).trim();
			const match=html.match(/^<p>([\s\S]*)<\/p>$/);
			return match&&!/<p[\s>]/i.test(match[1])?match[1].trim():html;
		}

		function showChoiceExplanation(qId,selectedIdx){
			const box=document.getElementById(`exp_${qId}`);
			if(!box)return;
			box.querySelectorAll('.sgml-explanation').forEach(item=>{
				item.hidden=Number(item.dataset.option)!==selectedIdx;
			});
		}

		function renderQuestionText(source){
			return renderEmbeddedSGML(String(source||''));
		}


		function splitTopLevelListFlexible(raw,char=','){
			return splitByChar(String(raw||''),char).filter(v=>v.trim()!=='');
		}

		function decodeInteractiveValue(raw){
			let value=String(raw===undefined||raw===null?'':raw).trim();
			if(value.length>=2&&value[0]==='`'&&value[value.length-1]==='`'){
				value=value.slice(1,-1);
			}
			return decodeSGMLEscapes(value);
		}

		function parseSimpleAttributeMap(raw){
			const attrs={};
			for(const part of splitByChar(String(raw||''),',')){
				if(!part)continue;
				const i=part.indexOf(':');
				if(i<0)continue;
				const key=part.slice(0,i).trim().toLowerCase();
				let value=part.slice(i+1).trim();
				if(/^true$/i.test(value))value=true;
				else if(/^false$/i.test(value))value=false;
				else if(/^[-+]?\d+(?:\.\d+)?$/.test(value))value=Number(value);
				attrs[key]=value;
			}
			return attrs;
		}

		function parseNestedBracketItems(raw){
			const text=String(raw||'').trim();
			const values=[];
			let pos=0;
			while(pos<text.length){
				while(pos<text.length&&/[\s,]/.test(text[pos]))pos++;
				if(pos>=text.length)break;
				if(text[pos]!=='[')return null;
				const part=extractBalanced(text,pos,'[',']');
				if(!part)return null;
				values.push(decodeInteractiveValue(part.content));
				pos=part.nextIdx;
			}
			return values.length?values:null;
		}

		function parseConnectColumnsIntegrated(raw){
			const first=extractBalanced(raw.trim(),0,'[',']');
			if(!first)throw new Error('Could not parse Connect column 1.');
			const rest=raw.slice(first.nextIdx).trim();
			const second=extractBalanced(rest,0,'[',']');
			if(!second)throw new Error('Could not parse Connect column 2.');

			const parseList=part=>splitByChar(part,',').map(decodeInteractiveValue);
			return{left:parseList(first.content),right:parseList(second.content)};
		}

		function parseConnectAnswersIntegrated(raw){
			const answers=[];
			let pos=0;
			while(pos<String(raw||'').length){
				const text=String(raw||'');
				while(pos<text.length&&/[\s,]/.test(text[pos]))pos++;
				if(pos>=text.length)break;
				if(text[pos]!=='['||text[pos+1]!=='['){
					throw new Error('Connect answers must use [[idx:n][idx:n]].');
				}
				const outer=extractBalanced(text,pos,'[',']');
				if(!outer)throw new Error('Unclosed Connect answer pair.');
				const inner=outer.content.trim();
				const a=extractBalanced(inner,0,'[',']');
				if(!a)throw new Error('Invalid first Connect answer index.');
				const b=extractBalanced(inner.slice(a.nextIdx).trim(),0,'[',']');
				if(!b)throw new Error('Invalid second Connect answer index.');
				const m1=a.content.match(/^\s*idx\s*:\s*(\d+)\s*$/i);
				const m2=b.content.match(/^\s*idx\s*:\s*(\d+)\s*$/i);
				if(!m1||!m2)throw new Error('Connect answers must use [idx:n][idx:n].');
				answers.push({left:Number(m1[1]),right:Number(m2[1])});
				pos=outer.nextIdx;
			}
			return answers;
		}

		function parseConnectAt(text,startIndex){
			const source=String(text||'');
			const head=source.slice(startIndex).match(/^<connect\s*:\s*/i);
			if(!head)return null;
			let cur=startIndex+head[0].length;

			while(/\s/.test(source[cur]||''))cur++;
			if(source[cur]!=='(')throw new Error('Connect is missing question (...).');
			const q=extractBalanced(source,cur,'(',')');
			if(!q)throw new Error('Unclosed Connect question.');
			cur=q.nextIdx;

			while(/\s/.test(source[cur]||''))cur++;
			if(source[cur]!=='[')throw new Error('Connect is missing columns [[...][...]].');
			const cols=extractBalanced(source,cur,'[',']');
			if(!cols)throw new Error('Unclosed Connect columns.');
			cur=cols.nextIdx;

			while(/\s/.test(source[cur]||''))cur++;
			if(source[cur]!=='{')throw new Error('Connect is missing attributes {...}.');
			const body=extractBalanced(source,cur,'{','}');
			if(!body)throw new Error('Unclosed Connect {...}.');
			cur=body.nextIdx;

			while(/\s/.test(source[cur]||''))cur++;
			if(source[cur]!=='>' )throw new Error('Connect is missing closing >.');
			cur++;

			const parts=splitByChar(body.content,'|');
			const answersPart=(parts.shift()||'').trim();
			const attrsRaw=parts.join('|').trim();
			const answersText=answersPart.replace(/^answers\s*:\s*/i,'').trim();
			const columns=parseConnectColumnsIntegrated(cols.content);
			const answers=parseConnectAnswersIntegrated(answersText);
			for(const pair of answers){
				if(pair.left<0||pair.left>=columns.left.length||pair.right<0||pair.right>=columns.right.length){
					throw new Error(`Connect answer index out of range: [${pair.left}] -> [${pair.right}]`);
				}
			}

			return{
				end:cur,
				question:decodeInteractiveValue(q.content),
				left:columns.left.map((value,index)=>({text:value,index})),
				right:columns.right.map((value,index)=>({text:value,index})),
				answers,
				attrs:parseSimpleAttributeMap(attrsRaw)
			};
		}

		function shuffleArrayCopy(array){
			const a=array.slice();
			for(let i=a.length-1;i>0;i--){
				const j=Math.floor(Math.random()*(i+1));
				[a[i],a[j]]=[a[j],a[i]];
			}
			return a;
		}

		function getConnectState(qId){
			const q=parsedQuestions[qId];
			return q&&q.type==='connect'?q:null;
		}

		function getConnectConnection(qId,side,index){
			const q=getConnectState(qId);
			if(!q)return null;
			return q.connections.find(pair=>pair[side]===index)||null;
		}

		function removeConnectConnection(qId,leftIdx,rightIdx){
			const q=getConnectState(qId);
			if(!q)return;
			q.connections=q.connections.filter(pair=>!(pair[0]===leftIdx&&pair[1]===rightIdx));
		}

		function toggleConnectLeft(qId,index){
			const q=getConnectState(qId);
			if(!q)return;
			const existing=getConnectConnection(qId,0,index);
			if(existing){
				removeConnectConnection(qId,existing[0],existing[1]);
				q.selectedLeft=null;
				q.selectedRight=null;
				drawConnectLines(qId);
				updateConnectItemClasses(qId);
				return;
			}
			q.selectedLeft=index;
			q.selectedRight=null;
			updateConnectItemClasses(qId);
		}

		function toggleConnectRight(qId,index){
			const q=getConnectState(qId);
			if(!q)return;
			const existing=getConnectConnection(qId,1,index);
			if(existing){
				removeConnectConnection(qId,existing[0],existing[1]);
				q.selectedLeft=null;
				q.selectedRight=null;
				drawConnectLines(qId);
				updateConnectItemClasses(qId);
				return;
			}
			if(q.selectedLeft===null)return;
			const old=getConnectConnection(qId,1,index);
			if(old)removeConnectConnection(qId,old[0],old[1]);
			removeConnectConnection(qId,q.selectedLeft,index);
			q.connections.push([q.selectedLeft,index]);
			q.selectedLeft=null;
			q.selectedRight=null;
			drawConnectLines(qId);
			updateConnectItemClasses(qId);
		}

		function updateConnectItemClasses(qId){
			const q=getConnectState(qId);
			const box=document.getElementById(qId);
			if(!q||!box)return;
			box.querySelectorAll('.sgml-connect-item.left').forEach(el=>{
				const idx=Number(el.dataset.idx);
				el.classList.toggle('selected',q.selectedLeft===idx);
				el.classList.toggle('matched',!!getConnectConnection(qId,0,idx));
			});
			box.querySelectorAll('.sgml-connect-item.right').forEach(el=>{
				const idx=Number(el.dataset.idx);
				el.classList.toggle('selected',q.selectedRight===idx);
				el.classList.toggle('matched',!!getConnectConnection(qId,1,idx));
			});
		}

		function drawConnectLines(qId){
			const q=getConnectState(qId);
			const box=document.getElementById(qId);
			if(!q||!box)return;
			const board=box.querySelector('.sgml-connect-board');
			const svg=box.querySelector('.sgml-connect-lines');
			if(!board||!svg)return;
			const rect=board.getBoundingClientRect();
			svg.setAttribute('viewBox',`0 0 ${rect.width} ${rect.height}`);
			svg.innerHTML='';
			for(const [li,ri] of q.connections){
				const left=box.querySelector(`.sgml-connect-item.left[data-idx="${li}"]`);
				const right=box.querySelector(`.sgml-connect-item.right[data-idx="${ri}"]`);
				if(!left||!right)continue;
				const a=left.getBoundingClientRect();
				const b=right.getBoundingClientRect();
				const x1=a.right-rect.left;
				const y1=a.top+a.height/2-rect.top;
				const x2=b.left-rect.left;
				const y2=b.top+b.height/2-rect.top;
				const bend=Math.max(24,(x2-x1)*0.45);
				const path=document.createElementNS('http://www.w3.org/2000/svg','path');
				path.setAttribute('d',`M ${x1} ${y1} C ${x1+bend} ${y1}, ${x2-bend} ${y2}, ${x2} ${y2}`);
				path.setAttribute('fill','none');
				path.setAttribute('stroke','#2563eb');
				path.setAttribute('stroke-width','3');
				path.setAttribute('stroke-linecap','round');
				svg.appendChild(path);
			}
			const status=box.querySelector('.sgml-connect-status');
			if(status)status.textContent=`${q.connections.length} connection${q.connections.length===1?'':'s'} made.`;
		}

		function flashWrongConnectPair(qId,leftIdx,rightIdx){
			const box=document.getElementById(qId);
			if(!box)return;
			const left=box.querySelector(`.sgml-connect-item.left[data-idx="${leftIdx}"]`);
			const right=box.querySelector(`.sgml-connect-item.right[data-idx="${rightIdx}"]`);
			[left,right].forEach(el=>{
				if(!el)return;
				el.classList.remove('flash-wrong');
				void el.offsetWidth;
				el.classList.add('flash-wrong');
				setTimeout(()=>el.classList.remove('flash-wrong'),700);
			});
		}

		function checkConnectAnswer(qId){
			const q=getConnectState(qId);
			if(!q)return;
			const box=document.getElementById(qId);
			const feedback=box?box.querySelector('.sgml-feedback'):null;
			box&&box.querySelectorAll('.sgml-connect-item').forEach(el=>el.classList.remove('flash-wrong'));
			const expected=new Set(q.answers.map(pair=>`${pair.left}:${pair.right}`));
			const actual=new Set(q.connections.map(pair=>`${pair[0]}:${pair[1]}`));

			if(actual.size<expected.size||q.connections.length<q.left.length){
				if(feedback){feedback.className='sgml-feedback incorrect';feedback.textContent='Connect all items first.';}
				return;
			}

			let correct=0;
			for(const key of actual){if(expected.has(key))correct++;}
			const allCorrect=correct===expected.size&&actual.size===expected.size;
			if(!allCorrect){
				for(const [left,right] of q.connections){
					if(!expected.has(`${left}:${right}`))flashWrongConnectPair(qId,left,right);
				}
			}
			if(feedback){
				feedback.className='sgml-feedback '+(allCorrect?'correct':'incorrect');
				feedback.textContent=allCorrect?'Correct!':'Incorrect!';
			}
		}

		function resetConnect(qId){
			const q=getConnectState(qId);
			const old=document.getElementById(qId);
			if(!q||!old)return;
			const wrapper=document.createElement('div');
			wrapper.innerHTML=buildConnectHTML({
				id:qId,
				questionRaw:q.questionRaw,
				left:q.left,
				right:q.right,
				answers:q.answers,
				attrs:q.attrs
			});
			const replacement=wrapper.firstElementChild;
			if(!replacement)return;
			old.replaceWith(replacement);
			setupConnectComponents();
			requestAnimationFrame(()=>drawConnectLines(qId));
		}

		function buildConnectHTML(q){
			const attrs=q.attrs||{};
			const displayLeft=attrs.shuffle===true?shuffleArrayCopy(q.left):q.left.slice();
			const displayRight=attrs.shuffle===true?shuffleArrayCopy(q.right):q.right.slice();
			parsedQuestions[q.id]={
				type:'connect',
				questionRaw:q.questionRaw,
				left:q.left,
				right:q.right,
				answers:q.answers,
				attrs,
				displayLeft,
				displayRight,
				connections:[],
				selectedLeft:null,
				selectedRight:null
			};

			const leftHTML=displayLeft.map(item=>`<div class="sgml-connect-item left" data-idx="${item.index}"><span class="idx">${item.index}</span><span>${renderQuestionText(item.text)}</span></div>`).join('');
			const rightHTML=displayRight.map(item=>`<div class="sgml-connect-item right" data-idx="${item.index}"><span class="idx">${item.index}</span><span>${renderQuestionText(item.text)}</span></div>`).join('');

			return`\
				<div class="sgml-qblock sgml-connect" id="${q.id}">\
					<div class="sgml-qtitle">${renderQuestionText(q.questionRaw)}</div>\
					<div class="sgml-connect-board">\
						<svg class="sgml-connect-lines" aria-hidden="true"></svg>\
						<div class="sgml-connect-column">\
							<div class="sgml-connect-heading">Column 1</div>\
							${leftHTML}\
						</div>\
						<div class="sgml-connect-column">\
							<div class="sgml-connect-heading">Column 2</div>\
							${rightHTML}\
						</div>\
					</div>\
					<div class="sgml-connect-status">0 connections made.</div>\
					<div class="sgml-controls">\
						<button type="button" onclick="checkConnectAnswer('${q.id}')">Check Answer</button>\
						<button type="button" onclick="resetConnect('${q.id}')">Reset</button>\
						<span class="sgml-feedback" id="fb_${q.id}"></span>\
					</div>\
				</div>`;
		}

		function setupConnectComponents(){
			document.querySelectorAll('.sgml-connect').forEach(box=>{
				const qId=box.id;
				box.querySelectorAll('.sgml-connect-item.left').forEach(item=>{
					if(item.dataset.bound==='true')return;
					item.dataset.bound='true';
					item.addEventListener('click',()=>toggleConnectLeft(qId,Number(item.dataset.idx)));
				});
				box.querySelectorAll('.sgml-connect-item.right').forEach(item=>{
					if(item.dataset.bound==='true')return;
					item.dataset.bound='true';
					item.addEventListener('click',()=>toggleConnectRight(qId,Number(item.dataset.idx)));
				});
				requestAnimationFrame(()=>drawConnectLines(qId));
			});
			if(!window.__sgmlConnectResizeBound){
				window.__sgmlConnectResizeBound=true;
				window.addEventListener('resize',()=>{
					document.querySelectorAll('.sgml-connect').forEach(box=>drawConnectLines(box.id));
				});
			}
		}

		function parseFlashcardListIntegrated(raw){
			const text=String(raw||'').trim();
			if(!text)return[];

			// Supports: [a,b,c], [a][b][c], and [[a][b][c]].
			if(text[0]==='['){
				const outer=extractBalanced(text,0,'[',']');
				if(outer&&outer.nextIdx===text.length){
					const inner=outer.content.trim();
					const grouped=parseNestedBracketItems(inner);
					if(grouped)return grouped;
					return splitByChar(inner,',').map(decodeInteractiveValue);
				}

				const grouped=parseNestedBracketItems(text);
				if(grouped)return grouped;
			}

			return splitByChar(text,',').map(decodeInteractiveValue);
		}

		function parseFlashcardAnswersIntegrated(raw){
			return parseFlashcardListIntegrated(raw);
		}

		function parseFlashcardQuestionsIntegrated(raw){
			return parseFlashcardListIntegrated(raw);
		}

		function parseFlashcardAt(text,startIndex){
			const source=String(text||'');
			const head=source.slice(startIndex).match(/^<flashcard\s*:?\s*/i);
			if(!head)return null;
			let cur=startIndex+head[0].length;
			while(/\s/.test(source[cur]||''))cur++;
			if(source[cur]!=='(')throw new Error('Flashcard is missing title (...).');
			const title=extractBalanced(source,cur,'(',')');
			if(!title)throw new Error('Unclosed Flashcard title.');
			cur=title.nextIdx;
			while(/\s/.test(source[cur]||''))cur++;
			if(source[cur]!=='[')throw new Error('Flashcard is missing questions [...].');
			const questions=extractBalanced(source,cur,'[',']');
			if(!questions)throw new Error('Unclosed Flashcard questions.');
			cur=questions.nextIdx;
			while(/\s/.test(source[cur]||''))cur++;
			if(source[cur]!=='{')throw new Error('Flashcard is missing answers {...}.');
			const body=extractBalanced(source,cur,'{','}');
			if(!body)throw new Error('Unclosed Flashcard answers.');
			cur=body.nextIdx;
			while(/\s/.test(source[cur]||''))cur++;
			if(source[cur]!=='>')throw new Error('Flashcard is missing closing >.');
			cur++;

			const parts=splitByChar(body.content,'|');
			const answersPart=(parts.shift()||'').trim();
			const attrsRaw=parts.join('|').trim();
			const answersText=answersPart.replace(/^answers\s*:\s*/i,'').trim();
			const questionList=parseFlashcardQuestionsIntegrated(questions.content);
			const answerList=parseFlashcardAnswersIntegrated(answersText);
			if(questionList.length!==answerList.length){
				throw new Error(`Flashcard needs the same number of questions and answers (${questionList.length} questions, ${answerList.length} answers).`);
			}

			return{
				end:cur,
				title:decodeInteractiveValue(title.content),
				questions:questionList.map((value,index)=>({text:value,index})),
				answers:answerList.map((value,index)=>({text:value,index})),
				attrs:parseSimpleAttributeMap(attrsRaw)
			};
		}

		function getFlashcardState(qId){
			const q=parsedQuestions[qId];
			return q&&q.type==='flashcard'?q:null;
		}

		function renderFlashcardCurrent(qId){
			const q=getFlashcardState(qId);
			const box=document.getElementById(qId);
			if(!q||!box)return;
			const progress=box.querySelector('.sgml-flashcard-progress');
			const card=box.querySelector('.sgml-flashcard-card');
			const front=box.querySelector('.sgml-flashcard-front');
			const back=box.querySelector('.sgml-flashcard-back');
			const summary=box.querySelector('.sgml-flashcard-summary');
			const controls=box.querySelector('.sgml-flashcard-controls');
			const navigation=box.querySelector('.sgml-flashcard-navigation');
			const previousButton=box.querySelector('.sgml-flashcard-prev');
			const nextButton=box.querySelector('.sgml-flashcard-next');
			const shuffleButton=box.querySelector('.sgml-flashcard-shuffle');
			if(!q.deck.length){
				if(progress)progress.textContent='No flashcards.';
				if(card)card.style.display='none';
				if(controls)controls.style.display='none';
				if(navigation)navigation.style.display='none';
				return;
			}
			if(navigation)navigation.style.display='flex';
			if(previousButton)previousButton.disabled=q.position<=0;
			if(nextButton)nextButton.disabled=q.position>=q.deck.length;
			if(shuffleButton)shuffleButton.style.display=q.attrs.shuffle===true?'inline-block':'none';
			if(q.position>=q.deck.length){
				if(progress)progress.textContent='Finished.';
				if(card)card.style.display='none';
				if(controls)controls.style.display='none';
				if(summary){
					summary.style.display='block';
					summary.innerHTML=`Finished. <strong>${q.correct}</strong> Correct, <strong>${q.wrong}</strong> Wrong, <strong>${q.skipped}</strong> Skipped.`+
						` <button type="button" onclick="restartFlashcards('${qId}')">Restart</button>`;
				}
				return;
			}
			const pair=q.deck[q.position];
			if(progress)progress.textContent=`Card ${q.position+1} of ${q.deck.length}`;
			if(front)front.innerHTML=renderQuestionText(pair.front);
			if(back)back.innerHTML=renderQuestionText(pair.back);
			if(card){
				card.style.display='flex';
				card.classList.remove('flashcard-anim-correct','flashcard-anim-wrong','flashcard-anim-skip','flashcard-anim-next','flashcard-anim-prev');
				card.classList.toggle('revealed',q.revealed);
				card.setAttribute('aria-expanded',q.revealed?'true':'false');
			}
			if(summary)summary.style.display='none';
			if(controls)controls.style.display='flex';
		}

		function animateFlashcard(qId,animationClass,callback){
			const q=getFlashcardState(qId);
			const box=document.getElementById(qId);
			const card=box&&box.querySelector('.sgml-flashcard-card');
			if(!q||!box||!card||q.animating)return;
			q.animating=true;
			card.classList.remove('flashcard-anim-correct','flashcard-anim-wrong','flashcard-anim-skip','flashcard-anim-next','flashcard-anim-prev');
			void card.offsetWidth;
			card.classList.add(animationClass);
			setTimeout(()=>{
				card.classList.remove(animationClass);
				q.animating=false;
				callback();
			},animationClass==='flashcard-anim-next'||animationClass==='flashcard-anim-prev'?300:animationClass==='flashcard-anim-wrong'?560:animationClass==='flashcard-anim-correct'?500:420);
		}

		function previousFlashcard(qId){
			const q=getFlashcardState(qId);
			if(!q||q.position<=0||q.animating)return;
			animateFlashcard(qId,'flashcard-anim-prev',()=>{
				q.position--;
				q.revealed=false;
				renderFlashcardCurrent(qId);
			});
		}

		function nextFlashcard(qId){
			const q=getFlashcardState(qId);
			if(!q||q.position>=q.deck.length||q.animating)return;
			animateFlashcard(qId,'flashcard-anim-next',()=>{
				q.position++;
				q.revealed=false;
				renderFlashcardCurrent(qId);
			});
		}

		function shuffleFlashcards(qId){
			const q=getFlashcardState(qId);
			if(!q||q.attrs.shuffle!==true||q.animating)return;
			q.deck=shuffleArrayCopy(q.baseDeck);
			q.position=0;
			q.revealed=false;
			renderFlashcardCurrent(qId);
		}

		function toggleFlashcard(qId){
			const q=getFlashcardState(qId);
			if(!q||q.position>=q.deck.length||q.animating)return;
			q.revealed=!q.revealed;
			renderFlashcardCurrent(qId);
		}

		function revealFlashcard(qId){
			const q=getFlashcardState(qId);
			if(!q||q.position>=q.deck.length||q.animating)return;
			q.revealed=true;
			renderFlashcardCurrent(qId);
		}

		function rateFlashcard(qId,rating){
			const q=getFlashcardState(qId);
			if(!q||q.position>=q.deck.length||q.animating)return;
			const animationClass=
				rating==='correct'?'flashcard-anim-correct':
				rating==='wrong'?'flashcard-anim-wrong':
				rating==='skip'?'flashcard-anim-skip':'';
			if(!animationClass)return;
			animateFlashcard(qId,animationClass,()=>{
				if(rating==='correct')q.correct++;
				else if(rating==='wrong')q.wrong++;
				else if(rating==='skip')q.skipped++;
				q.position++;
				q.revealed=false;
				renderFlashcardCurrent(qId);
			});
		}

		function restartFlashcards(qId){
			const q=getFlashcardState(qId);
			if(!q||q.animating)return;
			q.position=0;
			q.correct=0;
			q.wrong=0;
			q.skipped=0;
			q.revealed=false;
			if(q.attrs.shuffle===true)q.deck=shuffleArrayCopy(q.baseDeck);
			else q.deck=q.baseDeck.slice();
			renderFlashcardCurrent(qId);
		}

		function buildFlashcardHTML(q){
			const attrs=q.attrs||{};
			const baseDeck=q.questions.map((question,index)=>({front:question.text,back:q.answers[index].text,index}));
			const deck=attrs.shuffle===true?shuffleArrayCopy(baseDeck):baseDeck.slice();
			parsedQuestions[q.id]={
				type:'flashcard',
				title:q.title,
				baseDeck,
				deck,
				attrs,
				position:0,
				correct:0,
				wrong:0,
				skipped:0,
				revealed:false,
				animating:false
			};
			const card=deck[0];
			return`\
				<div class="sgml-qblock sgml-flashcard" id="${q.id}">\
					<div class="sgml-flashcard-title">${renderQuestionText(q.title)}</div>\
					<div class="sgml-flashcard-progress">Card 1 of ${deck.length}</div>\
					<div class="sgml-flashcard-card" role="button" tabindex="0" aria-expanded="false" onclick="toggleFlashcard('${q.id}')" onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();toggleFlashcard('${q.id}');}">\
						<div class="sgml-flashcard-inner">\
							<div class="sgml-flashcard-face sgml-flashcard-front-face">\
								<div class="sgml-flashcard-front">${renderQuestionText(card?card.front:'')}</div>\
								<div class="sgml-flashcard-hint">Tap the card to reveal the answer.</div>\
							</div>\
							<div class="sgml-flashcard-face sgml-flashcard-back-face">\
								<div class="sgml-flashcard-back"><div class="sgml-flashcard-label">Answer</div>${renderQuestionText(card?card.back:'')}</div>\
							</div>\
						</div>\
					</div>\
					<div class="sgml-flashcard-action-row">\
						<div class="sgml-controls sgml-flashcard-controls">\
							<button type="button" onclick="event.stopPropagation();rateFlashcard('${q.id}','correct')">Correct</button>\
							<button type="button" onclick="event.stopPropagation();rateFlashcard('${q.id}','wrong')">Wrong</button>\
							<button type="button" onclick="event.stopPropagation();rateFlashcard('${q.id}','skip')">Skip</button>\
						</div>\
						<div class="sgml-flashcard-navigation">\
							<button class="sgml-flashcard-prev" type="button" aria-label="Previous card" onclick="event.stopPropagation();previousFlashcard('${q.id}')">&lt;</button>\
							<button class="sgml-flashcard-shuffle" type="button" aria-label="Shuffle flashcards" onclick="event.stopPropagation();shuffleFlashcards('${q.id}')" style="display:${attrs.shuffle===true?'inline-block':'none'}">Shuffle</button>\
							<button class="sgml-flashcard-next" type="button" aria-label="Next card" onclick="event.stopPropagation();nextFlashcard('${q.id}')">&gt;</button>\
						</div>\
					</div>\
					<div class="sgml-flashcard-summary" style="display:none"></div>\
				</div>`;
		}
		// XML-style attributes are used by the newer notebook components. The
		// parser also accepts the project's older name:"value" attribute style.
		function parseNotebookTagAttributes(openTag){
			const attrs={};
			const source=String(openTag||'');
			const attributePattern=/([a-z][a-z0-9_-]*)\s*(?:=|:)\s*(?:"([^"]*)"|'([^']*)'|\[([^\]]*)\]|([^\s/>]+))/gi;
			let match;
			while((match=attributePattern.exec(source))!==null){
				const key=match[1].toLowerCase();
				let value=match[2]??match[3]??(match[4]!==undefined?match[4].split(',').map(item=>item.trim()):match[5])??'';
				if(typeof value==='string'&&/^true$/i.test(value))value=true;
				else if(typeof value==='string'&&/^false$/i.test(value))value=false;
				attrs[key]=value;
			}
			return attrs;
		}

		function findNotebookChildContent(source,tag){
			const found=findTagStart(String(source||''),tag,0);
			if(!found)return null;
			const matched=findMatchingTag(source,tag,found.end,true);
			return matched?matched.content:null;
		}

		function buildStructuredFlashcardsHTML(component){
			const attrs=parseNotebookTagAttributes(component.open);
			const cards=extractChildren(component.content,'card',true).children;
			if(!cards.length){
				return '<div class="sgml-notebook-error"><strong>Flashcard deck is empty.</strong> Add one or more &lt;card&gt; elements.</div>';
			}
			const questions=[];
			const answers=[];
			const invalid=[];
			cards.forEach((card,index)=>{
				const cardAttrs=parseNotebookTagAttributes(card.open);
				const front=findNotebookChildContent(card.content,'front');
				const back=findNotebookChildContent(card.content,'back');
				const frontValue=front===null?cardAttrs.front:front;
				const backValue=back===null?cardAttrs.back:back;
				if(frontValue===undefined||backValue===undefined){
					invalid.push(index+1);
					return;
				}
				questions.push({text:String(frontValue),index});
				answers.push({text:String(backValue),index});
			});
			if(invalid.length){
				return `<div class="sgml-notebook-error"><strong>Flashcard deck could not be rendered.</strong> Card ${invalid.join(', ')} needs both &lt;front&gt; and &lt;back&gt; content.</div>`;
			}
			const shuffle=attrs.shuffle===true||String(attrs.shuffle||'').toLowerCase()==='true';
			return buildFlashcardHTML({
				id:'sgmlq'+questionCounter++,
				title:attrs.title||'Flashcards',
				questions,
				answers,
				attrs:{shuffle}
			});
		}

		function sanitizeNotebookSVGIcon(source,accent){
			const raw=String(source||'').trim();
			if(!/^<svg\b[\s\S]*<\/svg\s*>$/i.test(raw)||typeof DOMParser==='undefined'||typeof XMLSerializer==='undefined')return'';
			try{
				const parsed=new DOMParser().parseFromString(raw,'image/svg+xml');
				const root=parsed.documentElement;
				if(!root||String(root.localName).toLowerCase()!=='svg'||parsed.querySelector('parsererror'))return'';
				const allowedElements=new Set(['svg','g','path','circle','rect','line','polyline','polygon','ellipse','defs','lineargradient','radialgradient','stop','clippath','mask','pattern','marker','title','desc','text','tspan']);
				const allowedAttributes=new Set(['xmlns','viewbox','width','height','x','y','x1','x2','y1','y2','cx','cy','r','rx','ry','d','points','fill','fill-rule','fill-opacity','stroke','stroke-width','stroke-linecap','stroke-linejoin','stroke-dasharray','stroke-dashoffset','stroke-opacity','opacity','transform','class','id','offset','stop-color','stop-opacity','gradientunits','gradienttransform','spreadmethod','clip-path','clip-rule','mask','role','aria-hidden','focusable','preserveaspectratio','vector-effect','font-size','text-anchor','dominant-baseline']);
				const cleanElement=element=>{
					const tag=String(element.localName||'').toLowerCase();
					if(!allowedElements.has(tag)){
						element.remove();
						return;
					}
					[...element.attributes].forEach(attribute=>{
						const name=String(attribute.name||'').toLowerCase();
						const value=String(attribute.value||'').trim();
						const safeLocalUrl=/^url\(\s*#[\w.-]+\s*\)$/i.test(value);
						if(!allowedAttributes.has(name)||/^on/i.test(name)||(/url\s*\(/i.test(value)&&!safeLocalUrl)||/javascript:/i.test(value)||/[<>]/.test(value))element.removeAttribute(attribute.name);
					});
					[...element.children].forEach(cleanElement);
				};
				cleanElement(root);
				if(!root.hasAttribute('viewBox'))root.setAttribute('viewBox','0 0 24 24');
				if(!root.hasAttribute('width'))root.setAttribute('width','20');
				if(!root.hasAttribute('height'))root.setAttribute('height','20');
				root.setAttribute('aria-hidden','true');
				root.setAttribute('focusable','false');
				root.setAttribute('class',((root.getAttribute('class')||'')+' sgml-notebox-custom-svg').trim());
				return new XMLSerializer().serializeToString(root);
			}catch(error){
				console.warn('Invalid notebox SVG icon:',error);
				return'';
			}
		}

		function getNotebookPresets(){
			return{
				'note':{label:'NOTE',icon:'note',color:'#475569',bg:'#f8fafc'},
				'important':{label:'IMPORTANT',icon:'alert-circle',color:'#b45309',bg:'#fffbeb'},
				'reminder':{label:'REMINDER',icon:'bell',color:'#a21caf',bg:'#fdf4ff'},
				'learn':{label:'LEARN',icon:'book-open',color:'#2563eb',bg:'#eff6ff'},
				'definition':{label:'DEFINITION',icon:'book-a',color:'#2563eb',bg:'#eff6ff'},
				'key':{label:'KEY IDEA',icon:'key',color:'#1d4ed8',bg:'#eff6ff'},
				'idea':{label:'IDEA',icon:'lightbulb',color:'#7c3aed',bg:'#f5f3ff'},
				'insight':{label:'INSIGHT',icon:'eye',color:'#6d28d9',bg:'#f5f3ff'},
				'concept':{label:'CONCEPT',icon:'book',color:'#4f46e5',bg:'#eef2ff'},
				'overview':{label:'OVERVIEW',icon:'map',color:'#475569',bg:'#f8fafc'},
				'summary':{label:'SUMMARY',icon:'list',color:'#0f766e',bg:'#f0fdfa'},
				'takeaway':{label:'KEY TAKEAWAY',icon:'bookmark',color:'#0f766e',bg:'#f0fdfa'},
				'objective':{label:'OBJECTIVE',icon:'target',color:'#1d4ed8',bg:'#eff6ff'},
				'goal':{label:'GOAL',icon:'flag',color:'#0f766e',bg:'#f0fdfa'},
				'fact':{label:'FACT',icon:'info',color:'#0369a1',bg:'#f0f9ff'},
				'example':{label:'EXAMPLE',icon:'image',color:'#15803d',bg:'#f0fdf4'},
				'counterexample':{label:'COUNTEREXAMPLE',icon:'x-circle',color:'#b45309',bg:'#fffbeb'},
				'analogy':{label:'ANALOGY',icon:'columns',color:'#7c3aed',bg:'#f5f3ff'},
				'comparison':{label:'COMPARISON',icon:'filter',color:'#4f46e5',bg:'#eef2ff'},
				'distinction':{label:'DISTINCTION',icon:'columns',color:'#4f46e5',bg:'#eef2ff'},
				'background':{label:'BACKGROUND',icon:'layers',color:'#64748b',bg:'#f8fafc'},
				'context':{label:'CONTEXT',icon:'map-pin',color:'#64748b',bg:'#f8fafc'},
				'detail':{label:'DETAIL',icon:'zoom-in',color:'#475569',bg:'#f8fafc'},
				'explanation':{label:'EXPLANATION',icon:'message-circle',color:'#0369a1',bg:'#f0f9ff'},
				'clarification':{label:'CLARIFICATION',icon:'message-question',color:'#0369a1',bg:'#f0f9ff'},
				'question':{label:'QUESTION',icon:'question',color:'#7c3aed',bg:'#f5f3ff'},
				'answer':{label:'ANSWER',icon:'check',color:'#15803d',bg:'#f0fdf4'},
				'discussion':{label:'DISCUSSION',icon:'users',color:'#0e7490',bg:'#ecfeff'},
				'reflection':{label:'REFLECTION',icon:'user',color:'#6d28d9',bg:'#f5f3ff'},
				'think':{label:'THINK ABOUT IT',icon:'brain',color:'#6d28d9',bg:'#f5f3ff'},
				'remember':{label:'REMEMBER',icon:'bookmark',color:'#a21caf',bg:'#fdf4ff'},
				'memorize':{label:'MEMORIZE',icon:'graduation',color:'#a21caf',bg:'#fdf4ff'},
				'review':{label:'REVIEW',icon:'refresh',color:'#0f766e',bg:'#f0fdfa'},
				'revision':{label:'REVISION',icon:'edit',color:'#0f766e',bg:'#f0fdfa'},
				'practice':{label:'PRACTICE',icon:'pencil',color:'#15803d',bg:'#f0fdf4'},
				'exercise':{label:'EXERCISE',icon:'dumbbell',color:'#15803d',bg:'#f0fdf4'},
				'quiz':{label:'QUIZ',icon:'clipboard',color:'#7c3aed',bg:'#f5f3ff'},
				'exam':{label:'EXAM',icon:'school',color:'#7c3aed',bg:'#f5f3ff'},
				'tip':{label:'TIP',icon:'hand',color:'#0e7490',bg:'#ecfeff'},
				'trick':{label:'TRICK',icon:'wand',color:'#0e7490',bg:'#ecfeff'},
				'shortcut':{label:'SHORTCUT',icon:'rocket',color:'#0e7490',bg:'#ecfeff'},
				'formula':{label:'FORMULA',icon:'calculator',color:'#c2410c',bg:'#fff7ed'},
				'equation':{label:'EQUATION',icon:'equal',color:'#c2410c',bg:'#fff7ed'},
				'theorem':{label:'THEOREM',icon:'sigma',color:'#4338ca',bg:'#eef2ff'},
				'principle':{label:'PRINCIPLE',icon:'compass',color:'#4338ca',bg:'#eef2ff'},
				'rule':{label:'RULE',icon:'shield-check',color:'#4338ca',bg:'#eef2ff'},
				'law':{label:'LAW',icon:'scale',color:'#4338ca',bg:'#eef2ff'},
				'method':{label:'METHOD',icon:'settings',color:'#2563eb',bg:'#eff6ff'},
				'process':{label:'PROCESS',icon:'workflow',color:'#2563eb',bg:'#eff6ff'},
				'steps':{label:'STEPS',icon:'list-ordered',color:'#2563eb',bg:'#eff6ff'},
				'procedure':{label:'PROCEDURE',icon:'workflow',color:'#2563eb',bg:'#eff6ff'},
				'instruction':{label:'INSTRUCTION',icon:'clipboard-check',color:'#2563eb',bg:'#eff6ff'},
				'guide':{label:'GUIDE',icon:'signpost',color:'#2563eb',bg:'#eff6ff'},
				'reference':{label:'REFERENCE',icon:'external-link',color:'#475569',bg:'#f8fafc'},
				'source':{label:'SOURCE',icon:'file-text',color:'#475569',bg:'#f8fafc'},
				'citation':{label:'CITATION',icon:'quote',color:'#475569',bg:'#f8fafc'},
				'quote':{label:'QUOTE',icon:'quote',color:'#475569',bg:'#f8fafc'},
				'evidence':{label:'EVIDENCE',icon:'file-check',color:'#0f766e',bg:'#f0fdfa'},
				'research':{label:'RESEARCH',icon:'flask',color:'#0e7490',bg:'#ecfeff'},
				'statistic':{label:'STATISTIC',icon:'chart-bar',color:'#0e7490',bg:'#ecfeff'},
				'data':{label:'DATA',icon:'database',color:'#0e7490',bg:'#ecfeff'},
				'observation':{label:'OBSERVATION',icon:'eye',color:'#0e7490',bg:'#ecfeff'},
				'experiment':{label:'EXPERIMENT',icon:'flask',color:'#0e7490',bg:'#ecfeff'},
				'result':{label:'RESULT',icon:'chart',color:'#15803d',bg:'#f0fdf4'},
				'conclusion':{label:'CONCLUSION',icon:'flag',color:'#15803d',bg:'#f0fdf4'},
				'hypothesis':{label:'HYPOTHESIS',icon:'lightbulb',color:'#7c3aed',bg:'#f5f3ff'},
				'assumption':{label:'ASSUMPTION',icon:'brain',color:'#b45309',bg:'#fffbeb'},
				'prerequisite':{label:'PREREQUISITE',icon:'lock',color:'#b45309',bg:'#fffbeb'},
				'dependency':{label:'DEPENDENCY',icon:'network',color:'#b45309',bg:'#fffbeb'},
				'requirement':{label:'REQUIREMENT',icon:'file-check',color:'#b45309',bg:'#fffbeb'},
				'limitation':{label:'LIMITATION',icon:'shield-alert',color:'#b45309',bg:'#fffbeb'},
				'exception':{label:'EXCEPTION',icon:'alert-triangle',color:'#b45309',bg:'#fffbeb'},
				'warning':{label:'WARNING',icon:'warning',color:'#b45309',bg:'#fffbeb'},
				'caution':{label:'CAUTION',icon:'alert',color:'#c2410c',bg:'#fff7ed'},
				'danger':{label:'DANGER',icon:'alert-circle',color:'#b91c1c',bg:'#fef2f2'},
				'error':{label:'ERROR',icon:'error',color:'#b91c1c',bg:'#fef2f2'},
				'mistake':{label:'MISTAKE',icon:'x-circle',color:'#b91c1c',bg:'#fef2f2'},
				'misconception':{label:'MISCONCEPTION',icon:'brain-question',color:'#b91c1c',bg:'#fef2f2'},
				'pitfall':{label:'PITFALL',icon:'alert-triangle',color:'#b91c1c',bg:'#fef2f2'},
				'debug':{label:'DEBUG',icon:'bug',color:'#b91c1c',bg:'#fef2f2'},
				'success':{label:'SUCCESS',icon:'trophy',color:'#15803d',bg:'#f0fdf4'},
				'completed':{label:'COMPLETED',icon:'check-circle',color:'#15803d',bg:'#f0fdf4'},
				'progress':{label:'IN PROGRESS',icon:'pie-chart',color:'#0e7490',bg:'#ecfeff'},
				'todo':{label:'TO DO',icon:'list-check',color:'#2563eb',bg:'#eff6ff'},
				'task':{label:'TASK',icon:'list-check',color:'#2563eb',bg:'#eff6ff'},
				'action':{label:'ACTION REQUIRED',icon:'hand',color:'#c2410c',bg:'#fff7ed'},
				'priority':{label:'PRIORITY',icon:'star',color:'#b45309',bg:'#fffbeb'},
				'deadline':{label:'DEADLINE',icon:'hourglass',color:'#b91c1c',bg:'#fef2f2'},
				'schedule':{label:'SCHEDULE',icon:'clock',color:'#2563eb',bg:'#eff6ff'},
				'event':{label:'EVENT',icon:'calendar',color:'#2563eb',bg:'#eff6ff'},
				'resource':{label:'RESOURCE',icon:'folder-open',color:'#0e7490',bg:'#ecfeff'},
				'link':{label:'LINK',icon:'link',color:'#2563eb',bg:'#eff6ff'},
				'code':{label:'CODE',icon:'code',color:'#475569',bg:'#f8fafc'},
				'syntax':{label:'SYNTAX',icon:'braces',color:'#475569',bg:'#f8fafc'},
				'command':{label:'COMMAND',icon:'terminal',color:'#475569',bg:'#f8fafc'},
				'output':{label:'OUTPUT',icon:'arrow-down',color:'#0f766e',bg:'#f0fdfa'},
				'input':{label:'INPUT',icon:'arrow-up',color:'#0e7490',bg:'#ecfeff'},
				'case-study':{label:'CASE STUDY',icon:'briefcase',color:'#0e7490',bg:'#ecfeff'},
				'scenario':{label:'SCENARIO',icon:'map',color:'#0e7490',bg:'#ecfeff'},
				'pros':{label:'ADVANTAGES',icon:'thumbs-up',color:'#15803d',bg:'#f0fdf4'},
				'cons':{label:'DISADVANTAGES',icon:'trending-down',color:'#b45309',bg:'#fffbeb'},
				'advantage':{label:'ADVANTAGE',icon:'plus',color:'#15803d',bg:'#f0fdf4'},
				'disadvantage':{label:'DISADVANTAGE',icon:'thumbs-down',color:'#b45309',bg:'#fffbeb'},
				'alternative':{label:'ALTERNATIVE',icon:'repeat',color:'#7c3aed',bg:'#f5f3ff'},
				'decision':{label:'DECISION',icon:'split',color:'#7c3aed',bg:'#f5f3ff'},
				'recommendation':{label:'RECOMMENDATION',icon:'star',color:'#0f766e',bg:'#f0fdfa'},
				'challenge':{label:'CHALLENGE',icon:'fire',color:'#c2410c',bg:'#fff7ed'},
				'open-question':{label:'OPEN QUESTION',icon:'message-question',color:'#7c3aed',bg:'#f5f3ff'},
				'personal-note':{label:'PERSONAL NOTE',icon:'note',color:'#64748b',bg:'#f8fafc'},
				'privacy':{label:'PRIVACY',icon:'eye-off',color:'#0f766e',bg:'#f0fdfa'},
				'safety':{label:'SAFETY',icon:'shield-check',color:'#0f766e',bg:'#f0fdfa'},
				'pro-tip':{label:'PRO TIP',icon:'medal',color:'#0e7490',bg:'#ecfeff'},
				'common-mistake':{label:'COMMON MISTAKE',icon:'error',color:'#b91c1c',bg:'#fef2f2'},
				'quick-fact':{label:'QUICK FACT',icon:'info',color:'#0369a1',bg:'#f0f9ff'},
				'important-date':{label:'IMPORTANT DATE',icon:'calendar-check',color:'#b45309',bg:'#fffbeb'},
				'follow-up':{label:'FOLLOW UP',icon:'send',color:'#a21caf',bg:'#fdf4ff'},
				'pending':{label:'PENDING',icon:'clock',color:'#b45309',bg:'#fffbeb'},
				'blocked':{label:'BLOCKED',icon:'ban',color:'#b91c1c',bg:'#fef2f2'},
				'optional':{label:'OPTIONAL',icon:'more-horizontal',color:'#64748b',bg:'#f8fafc'},
				'required':{label:'REQUIRED',icon:'clipboard-check',color:'#b91c1c',bg:'#fef2f2'},
				'new':{label:'NEW',icon:'sparkles',color:'#7c3aed',bg:'#f5f3ff'},
				'updated':{label:'UPDATED',icon:'refresh',color:'#2563eb',bg:'#eff6ff'},
				'deprecated':{label:'DEPRECATED',icon:'archive',color:'#64748b',bg:'#f1f5f9'},
				'preview':{label:'PREVIEW',icon:'eye',color:'#2563eb',bg:'#eff6ff'},
				'draft':{label:'DRAFT',icon:'edit',color:'#64748b',bg:'#f8fafc'},
				'final':{label:'FINAL',icon:'check-circle',color:'#15803d',bg:'#f0fdf4'},
			};
		}

		function buildNotebookBoxHTML(component){
			const attrs=parseNotebookTagAttributes(component.open);
			const presets=getNotebookPresets();
			const requested=String(attrs.type||attrs.kind||'note').trim().toLowerCase();
			const kind=Object.prototype.hasOwnProperty.call(presets,requested)?requested:'custom';
			// Unknown type names remain useful custom labels instead of silently
			// collapsing to NOTE. Authors can still style them with color/bg/icon.
			const customLabel=requested.replace(/[-_]+/g,' ').replace(/\b\w/g,char=>char.toUpperCase()).toUpperCase()||'NOTE';
			const preset=presets[requested]||{label:customLabel,icon:'note',color:'#475569',bg:'#f8fafc'};
			// New attributes take precedence. Existing color/col and named icon
			// values remain supported for backwards compatibility.
			const accent=sanitizeSGMLColor(attrs.accent||attrs.color||attrs.col)||preset.color;
			const background=sanitizeSGMLColor(attrs.bg)||preset.bg;
			const title=attrs.title||preset.label;
			const requestedIcon=String(attrs.icon||'').trim();
			let icon='';
			let motionIcon='custom';
			if(requestedIcon&&/^<svg\b/i.test(requestedIcon)){
				icon=sanitizeNotebookSVGIcon(requestedIcon,accent);
			}else{
				motionIcon=window.SGMLICON&&window.SGMLICON[requestedIcon.toLowerCase()]?requestedIcon.toLowerCase():preset.icon;
				icon=typeof window.renderSGMLIcon==='function'
					?window.renderSGMLIcon(motionIcon,`scale:[18] color:"${accent}"`)
					:'';
			}
			const safeMotionIcon=/^[a-z0-9-]+$/i.test(motionIcon)?motionIcon:'custom';
			const content=renderEmbeddedSGML(component.content||'');
			return `<aside class="sgml-notebox sgml-notebox-${kind}" style="--sgml-notebox-accent:${escapeHTMLAttribute(accent)};--sgml-notebox-bg:${escapeHTMLAttribute(background)}">`+
				`<div class="sgml-notebox-heading">${icon?`<span class="sgml-notebox-icon" data-icon="${safeMotionIcon}" style="color:${escapeHTMLAttribute(accent)}">${icon}</span>`:''}<span>${renderMarkdown(String(title),{inline:true})}</span></div>`+
				`<div class="sgml-notebox-content">${content}</div></aside>`;
		}

		// ---- <bookmark .../> --------------------------------------------------
		// A self-closing tag. It renders a zero-height anchor at its position;
		// js/sgml-bookmarks.js turns every anchor into a fixed side tab.
		let sgmlBookmarkCounter=0;

		function extractBookmarkTags(text,store){
			let out='';
			let cursor=0;
			while(cursor<text.length){
				const found=findTagStart(text,'bookmark',cursor);
				if(!found)break;
				out+=text.slice(cursor,found.index);
				let end=found.end;
				if(!/\/\s*>$/.test(found.open)){
					const close=text.slice(end).match(/^\s*<\/bookmark\s*>/i);
					if(close)end+=close[0].length;
				}
				store.push(found.open);
				out+=`\n\n<div data-sgml-bookmark-slot="${store.length-1}"></div>\n\n`;
				cursor=end;
			}
			return out+text.slice(cursor);
		}

		// Resolves icon markup for a bookmark. `icon` may be an inline <svg> or an
		// icon name; unknown names fall back to the notebox `type` icon, then to
		// the default Bookmark icon.
		function resolveBookmarkIconHTML(requestedIcon,preset,accent){
			requestedIcon=String(requestedIcon||'').trim();
			if(requestedIcon&&/^<svg\b/i.test(requestedIcon)){
				const svg=sanitizeNotebookSVGIcon(requestedIcon,accent);
				if(svg)return svg;
			}
			const known=name=>window.SGMLICON&&window.SGMLICON[String(name||'').toLowerCase()];
			const name=known(requestedIcon)?requestedIcon.toLowerCase():(preset&&known(preset.icon)?preset.icon:'bookmark');
			return typeof window.renderSGMLIcon==='function'
				?window.renderSGMLIcon(name,`scale:[18] color:"${accent}"`)
				:'';
		}

		function buildBookmarkAnchorHTML(open){
			const attrs=parseNotebookTagAttributes(open);
			const requestedType=String(attrs.type||attrs.kind||'').trim().toLowerCase();
			const preset=getNotebookPresets()[requestedType]||null;
			const accent=sanitizeSGMLColor(attrs.accent||attrs.color||attrs.col)||(preset?preset.color:'#2563eb');
			const title=String(attrs.title||(preset?preset.label:'Bookmark'));
			const subtitle=String(attrs.subtitle||'');
			const side=String(attrs.side||'right').trim().toLowerCase()==='left'?'left':'right';
			const userDefined=readSGMLBooleanAttribute(open,'userdefined');
			const iconHTML=resolveBookmarkIconHTML(attrs.icon,preset,accent);
			const knownIcon=name=>window.SGMLICON&&window.SGMLICON[String(name||'').toLowerCase()];
			const iconName=/^<svg\b/i.test(String(attrs.icon||'').trim())?'':(knownIcon(attrs.icon)?String(attrs.icon).toLowerCase():(preset&&knownIcon(preset.icon)?preset.icon:'bookmark'));
			const id=`sgml-bookmark-${sgmlBookmarkCounter++}`;
			return `<div class="sgml-bookmark-anchor" id="${id}" data-sgml-bookmark="true" data-title="${escapeHTMLAttribute(title)}" data-subtitle="${escapeHTMLAttribute(subtitle)}" data-accent="${escapeHTMLAttribute(accent)}" data-side="${side}" data-icon="${escapeHTMLAttribute(iconName)}" data-userdefined="${userDefined}"><template class="sgml-bookmark-icon-src">${iconHTML}</template></div>`;
		}

		function buildNotebookChecklistHTML(component){
			const attrs=parseNotebookTagAttributes(component.open);
			const items=extractChildren(component.content,'item',true).children;
			const title=attrs.title||'Checklist';
			const list=items.map((item,index)=>{
				const itemAttrs=parseNotebookTagAttributes(item.open);
				const checked=itemAttrs.checked===true||String(itemAttrs.checked||'').toLowerCase()==='true';
				const id=`sgml-notebook-check-${questionCounter++}`;
				const content=renderEmbeddedSGML(item.content||'').replace(/^\s*<p>([\s\S]*?)<\/p>\s*$/i,'$1');
				return `<label class="sgml-notebook-check-item" for="${id}"><input id="${id}" type="checkbox"${checked?' checked':''}><div class="sgml-notebook-check-text">${content||`Task ${index+1}`}</div></label>`;
			}).join('');
			return `<section class="sgml-notebook-checklist"><h3>${renderMarkdown(String(title),{inline:true})}</h3><div class="sgml-notebook-checklist-items">${list||'<p class="sgml-notebook-empty">Add &lt;item&gt; entries to create checklist tasks.</p>'}</div></section>`;
		}

		function buildNotebookGlossaryHTML(component){
			const attrs=parseNotebookTagAttributes(component.open);
			const terms=extractChildren(component.content,'term',true).children;
			const title=attrs.title||'Key Terms';
			const rows=terms.map((term,index)=>{
				const termAttrs=parseNotebookTagAttributes(term.open);
				const name=termAttrs.name||termAttrs.title||`Term ${index+1}`;
				const definition=renderEmbeddedSGML(term.content||'');
				return `<div class="sgml-notebook-glossary-entry"><dt>${renderMarkdown(String(name),{inline:true})}</dt><dd>${definition}</dd></div>`;
			}).join('');
			return `<section class="sgml-notebook-glossary"><h3>${renderMarkdown(String(title),{inline:true})}</h3><dl>${rows||'<div class="sgml-notebook-empty">Add &lt;term name="..."&gt; entries to build the glossary.</div>'}</dl></section>`;
		}

		function buildQuickReviewHTML(component){
			const attrs=parseNotebookTagAttributes(component.open);
			const facts=extractChildren(component.content,'fact',true).children;
			const title=attrs.title||'Quick Review';
			const cards=facts.map((fact,index)=>{
				const factAttrs=parseNotebookTagAttributes(fact.open);
				const label=factAttrs.label||factAttrs.title||`Review ${index+1}`;
				return `<div class="sgml-quickreview-fact"><div class="sgml-quickreview-label">${renderMarkdown(String(label),{inline:true})}</div><div class="sgml-quickreview-content">${renderEmbeddedSGML(fact.content||'')}</div></div>`;
			}).join('');
			return `<section class="sgml-quickreview"><h3>${renderMarkdown(String(title),{inline:true})}</h3><div class="sgml-quickreview-grid">${cards||renderEmbeddedSGML(component.content||'')}</div></section>`;
		}

		function buildCornellNotesHTML(component){
			const attrs=parseNotebookTagAttributes(component.open);
			const cue=findNotebookChildContent(component.content,'cue');
			const notes=findNotebookChildContent(component.content,'notes');
			const summary=findNotebookChildContent(component.content,'summary');
			const title=attrs.title||'Cornell Notes';
			const cueHTML=cue===null?'':renderEmbeddedSGML(cue);
			const notesHTML=notes===null?'':renderEmbeddedSGML(notes);
			const summaryHTML=summary===null?'':renderEmbeddedSGML(summary);
			return `<section class="sgml-cornell-notes"><h3>${renderMarkdown(String(title),{inline:true})}</h3><div class="sgml-cornell-grid"><div class="sgml-cornell-cue"><div class="sgml-cornell-label">${escapeHTMLText(attrs.cuelabel||'Cues')}</div>${cueHTML}</div><div class="sgml-cornell-main"><div class="sgml-cornell-label">${escapeHTMLText(attrs.noteslabel||'Notes')}</div>${notesHTML}</div></div>${summary===null?'':`<div class="sgml-cornell-summary"><div class="sgml-cornell-label">${escapeHTMLText(attrs.summarylabel||'Summary')}</div>${summaryHTML}</div>`}</section>`;
		}

		function buildSpoilerHTML(component){
			const id=`sgml-spoiler-${sgmlSpoilerIdCounter++}`;
			let content=renderEmbeddedSGML(component.content||'');

			// A spoiler behaves like an inline element. If the content rendered
			// as one normal Markdown paragraph, remove only that generated
			// paragraph wrapper so text stays in the surrounding line flow.
			content=content.replace(/^\s*<p>([\s\S]*?)<\/p>\s*$/i,'$1');

			return`<span class="sgml-spoiler" id="${id}"><span class="sgml-spoiler-content">${content}</span><span class="sgml-spoiler-overlay" role="button" tabindex="0" aria-label="Reveal spoiler" onclick="revealSpoiler('${id}')" onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();revealSpoiler('${id}');}"></span></span>`;
		}

		function encircleNeedsBlockLayout(source){
			const text=normalizeComponentSource(source||'');
			// Headings, lists, quotes, fenced code, tables and separated paragraphs
			// are block Markdown. They must be wrapped by a block container rather
			// than an inline span, otherwise the browser reparses the span around
			// block elements and the encircle no longer covers the user's range.
			return /(?:^|\n)\s{0,3}(?:#{1,6}\s+|>\s?|[-+*]\s+|\d+[.)]\s+|```|~~~|\$\$|\|.*\|\s*$|<(?:p|div|h[1-6]|ul|ol|blockquote|pre|table)\b)/im.test(text)
				|| /\n\s*\n/.test(text.trim());
		}

		function buildEncircleHTML(component,forceBlock=false){
			const attrs=parseComponentAttributes(component.open||'');
			const candidate=String(attrs.col||'#c62828').trim();
			const color=/^#(?:[0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i.test(candidate)?candidate:'#c62828';
			let content=renderEmbeddedSGML(component.content||'');
			const blockLayout=forceBlock||encircleNeedsBlockLayout(component.content||'');

			if(blockLayout){
				return `<div class="sgml-encircle sgml-encircle-block" style="--sgml-encircle-color:${escapeHTMLAttribute(color)}"><div class="sgml-encircle-content">${content}</div></div>`;
			}

			content=content.replace(/^\s*<p>([\s\S]*?)<\/p>\s*$/i,'$1');
			return `<span class="sgml-encircle" style="--sgml-encircle-color:${escapeHTMLAttribute(color)}"><span class="sgml-encircle-content">${content}</span></span>`;
		}

		function readSGMLAttribute(tag,name){
			const safeName=String(name).replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
			const match=String(tag||'').match(new RegExp(`(?:^|\\s)${safeName}(?:\\s*[:=]\\s*(?:\"([^\"]*)\"|'([^']*)'|([^\\s>]+)))?(?=\\s|/?>)`,'i'));
			if(!match)return{present:false,value:''};
			return{present:true,value:match[1]??match[2]??match[3]??''};
		}

		function readSGMLBooleanAttribute(tag,name){
			const attr=readSGMLAttribute(tag,name);
			if(!attr.present)return false;
			return !/^(?:false|0|no|off)$/i.test(String(attr.value).trim());
		}

		function renderInlineComponentContent(source){
			return renderEmbeddedSGML(String(source||'')).replace(/^\s*<p>([\s\S]*?)<\/p>\s*$/i,'$1');
		}

		function renderedDictionaryText(source){
			const template=document.createElement('template');
			template.innerHTML=renderInlineComponentContent(source);
			return String(template.content.textContent||'').replace(/\u200b/g,'').normalize('NFC');
		}

		function buildDictionaryInlineHTML(component){
			const rawContent=String(component.content||'');
			const content=renderInlineComponentContent(rawContent);
			if(component.type==='dict-definition'){
				const id=`sgml-dict-def-${dictDefinitionCounter++}`;
				const flags={
					caseSensitive:readSGMLBooleanAttribute(component.open,'caseSensitive'),
					ignoreWhitespace:readSGMLBooleanAttribute(component.open,'ignoreWhitespace'),
					ignoreNewline:readSGMLBooleanAttribute(component.open,'ignoreNewline'),
					ignoreSpace:readSGMLBooleanAttribute(component.open,'ignoreSpace'),
					ignoreSGML:readSGMLBooleanAttribute(component.open,'ignoreSGML'),
					allowFirsttextMatching:readSGMLBooleanAttribute(component.open,'allowFirsttextMatching')
				};
				return `<span class="sgml-dict-definition" id="${id}" data-case-sensitive="${flags.caseSensitive}" data-ignore-whitespace="${flags.ignoreWhitespace}" data-ignore-newline="${flags.ignoreNewline}" data-ignore-space="${flags.ignoreSpace}" data-ignore-sgml="${flags.ignoreSGML}" data-allow-first-text="${flags.allowFirsttextMatching}">${content}</span>`;
			}
			// The first non-empty source line is retained separately. Its rendered
			// text is used as an additional term only when a definition opts in.
			const firstSourceLine=rawContent.replace(/^\s+/,'').split(/\r?\n/,1)[0]||'';
			const firstText=firstSourceLine.trim()?renderedDictionaryText(firstSourceLine):'';
			return `<span class="sgml-dict-word" data-dict-word="true" data-first-text="${escapeHTMLAttribute(firstText)}">${content}</span>`;
		}

		function normalizeDictionaryText(value,flags={}){
			// Dictionary comparisons always use rendered DOM text, never source
			// Markdown/SGML syntax or the type of Markdown element that contained it.
			let text=String(value||'').replace(/\r\n?/g,'\n').replace(/[\u200b-\u200d\ufeff]/g,'').normalize('NFC');
			if(flags.ignoreSGML)text=text.replace(/\u00a0/g,' ');
			if(flags.ignoreWhitespace)text=text.replace(/\s+/g,'');
			else{
				if(flags.ignoreNewline)text=text.replace(/\n/g,'');
				if(flags.ignoreSpace)text=text.replace(/[ \t\f\v]/g,'');
			}
			if(!flags.caseSensitive)text=text.toLocaleLowerCase();
			return text;
		}

		let activeDictionaryLink=null;
		let activeDictionaryDefinition=null;
		let dictionaryEventsBound=false;

		function clearDictionaryHighlight(){
			if(activeDictionaryDefinition)activeDictionaryDefinition.classList.remove('sgml-dict-definition-active');
			if(activeDictionaryLink)activeDictionaryLink.setAttribute('aria-pressed','false');
			activeDictionaryLink=null;
			activeDictionaryDefinition=null;
		}

		function setupDictionaryLinks(target){
			if(!target)return;
			const definitions=[...document.querySelectorAll('.sgml-dict-definition[id]')];
			// Resolve against the entire rendered document so a definition appended
			// later can link words from an earlier renderSGMLInto() fragment.
			const words=[...document.querySelectorAll('.sgml-dict-word')];
			words.forEach(word=>{
				if(word.dataset.linked==='true')return;
				const visibleText=word.textContent||'';
				const firstText=word.dataset.firstText||'';
				const definition=definitions.find(item=>{
					const flags={
						caseSensitive:item.dataset.caseSensitive==='true',
						ignoreWhitespace:item.dataset.ignoreWhitespace==='true',
						ignoreNewline:item.dataset.ignoreNewline==='true',
						ignoreSpace:item.dataset.ignoreSpace==='true',
						ignoreSGML:item.dataset.ignoreSgml==='true'
					};
					const terms=[visibleText];
					if(item.dataset.allowFirstText==='true'&&firstText)terms.push(firstText);
					const expected=normalizeDictionaryText(item.textContent,flags);
					return terms.some(term=>normalizeDictionaryText(term,flags)===expected);
				});
				if(!definition){word.classList.add('sgml-dict-word-unmatched');return;}
				const link=document.createElement('a');
				link.className='sgml-dict-link';
				link.href=`#${definition.id}`;
				link.setAttribute('aria-label',`Go to definition: ${definition.textContent.trim()}`);
				link.setAttribute('aria-pressed','false');
				link.title='Show definition';
				link.dataset.definitionId=definition.id;
				link.append(...word.childNodes);
				word.replaceWith(link);
			});

			if(!dictionaryEventsBound){
				dictionaryEventsBound=true;
				document.addEventListener('pointerdown',event=>{
					if(event.target&&event.target.closest&&event.target.closest('.sgml-dict-link'))return;
					clearDictionaryHighlight();
				});
				document.addEventListener('click',event=>{
					const link=event.target&&event.target.closest?event.target.closest('.sgml-dict-link'):null;
					if(!link)return;
					event.preventDefault();
					const definition=document.getElementById(link.dataset.definitionId||'');
					if(!definition)return;
					if(activeDictionaryLink===link){clearDictionaryHighlight();return;}
					clearDictionaryHighlight();
					activeDictionaryLink=link;
					activeDictionaryDefinition=definition;
					link.setAttribute('aria-pressed','true');
					definition.classList.add('sgml-dict-definition-active');
					definition.scrollIntoView({behavior:'smooth',block:'center'});
				});
			}
		}

		function revealSpoiler(id){
			const wrap=document.getElementById(id);
			if(!wrap)return;
			wrap.classList.add('sgml-spoiler-revealed');
			const overlay=wrap.querySelector('.sgml-spoiler-overlay');
			if(overlay)overlay.remove();
		}

		function getQuestionParsedValues(q,answersList){
			if(q.preparsed){
				return{
					props:q.props||{},
					correctAnswers:Array.isArray(q.correctAnswers)?q.correctAnswers:[]
				};
			}
			return parsePropsAndAnswers(q.correctAndPropsRaw,answersList);
		}

		function buildQuestionControls(q,label){
			// Inside <questionaires checkertoggle> each question keeps its own Check
			// button in the markup; CSS shows it only while the toggle is on.
			const button=q.suppressIndividualCheck
				?(q.checkerToggle?`<button type="button" class="sgml-individual-check" onclick="${q.checkFunction}('${q.id}')">${label}</button>`:'')
				:`<button type="button" onclick="${q.checkFunction}('${q.id}')">${label}</button>`;
			return `<div class="sgml-controls">${button}<span class="sgml-feedback" id="fb_${q.id}"></span></div>`;
		}

		function buildChoicesHTML(q){
			const qHTML=renderQuestionText(q.questionRaw);
			let options;
			let explanations;
			if(Array.isArray(q.options)){
				// <opt> elements were already split into text + explanation.
				options=q.options;
				explanations=Array.isArray(q.optionExplanations)?q.optionExplanations:[];
			}else{
				const split=splitOptionList(q.answersRaw).map(splitOptionExplanation);
				options=split.map(item=>item.text);
				explanations=split.map(item=>item.explanation);
			}
			const parsed=getQuestionParsedValues(q,options);

			parsedQuestions[q.id]={
				type:'choices',
				options,
				explanations,
				correctAnswers:parsed.correctAnswers,
				props:parsed.props,
				questionaireId:q.questionaireId||null
			};

			let optionsHTML='';
			options.forEach((opt,idx)=>{
				optionsHTML+=`
					<label class="sgml-option">
						<input type="radio" name="radio_${q.id}" value="${idx}">
						<span>${renderOptionText(opt)}</span>
					</label>`;
			});

			const explanationItems=explanations
				.map((text,idx)=>text?`<div class="sgml-explanation" data-option="${idx}" hidden>${renderOptionText(text)}</div>`:'')
				.join('');
			const explanationsHTML=explanationItems
				?`<div class="sgml-explanations" id="exp_${q.id}" aria-live="polite">${explanationItems}</div>`
				:'';

			return`
				<div class="sgml-qblock" id="${q.id}">
					<div class="sgml-qtitle">${qHTML}</div>
					<div class="sgml-options">${optionsHTML}</div>
					${buildQuestionControls({...q,checkFunction:'checkChoicesAnswer'},'Check Answer')}
					${explanationsHTML}
				</div>`;
		}

		function buildFillinHTML(q){
			const qHTML=renderQuestionText(q.questionRaw);
			const answersList=Array.isArray(q.options)?q.options:splitByChar(q.answersRaw,',');
			const parsed=getQuestionParsedValues(q,answersList);

			parsedQuestions[q.id]={
				type:'fillin',
				correctAnswers:parsed.correctAnswers,
				props:parsed.props,
				questionaireId:q.questionaireId||null
			};

			return`
				<div class="sgml-qblock" id="${q.id}">
					<div class="sgml-qtitle">${qHTML}</div>
					<div class="sgml-inputs">
						<input type="text" class="sgml-text-input" id="input_${q.id}" placeholder="Type answer..." autocomplete="off">
					</div>
					${buildQuestionControls({...q,checkFunction:'checkFillinAnswer'},'Check Answer')}
				</div>`;
		}

		function buildEnumerationHTML(q){
			const qHTML=renderQuestionText(q.questionRaw);
			const answersList=Array.isArray(q.options)?q.options:splitByChar(q.answersRaw,',');
			const parsed=getQuestionParsedValues(q,answersList);

			if(parsed.props.type==='order'){
				const items=answersList.length?answersList:parsed.correctAnswers;
				parsedQuestions[q.id]={
					type:'enum_order',
					correctAnswers:parsed.correctAnswers,
					props:parsed.props,
					questionaireId:q.questionaireId||null
				};

				let listItemsHTML='';
				items.forEach(item=>{
					listItemsHTML+=`
						<li class="sgml-order-item" draggable="true" data-raw="${encodeURIComponent(item)}">
							<span>${renderQuestionText(item)}</span>
							<div class="sgml-item-actions">
								<button type="button" onclick="moveOrderItem('${q.id}',this,-1)">▲</button>
								<button type="button" onclick="moveOrderItem('${q.id}',this,1)">▼</button>
							</div>
						</li>`;
				});

				return`
					<div class="sgml-qblock" id="${q.id}">
						<div class="sgml-qtitle">${qHTML}</div>
						<ul class="sgml-order-list" id="order_list_${q.id}" data-touched="false">${listItemsHTML}</ul>
						${buildQuestionControls({...q,checkFunction:'checkEnumOrderAnswer'},'Check Order')}
					</div>`;
			}

			const count=parsed.props.count||parsed.correctAnswers.length||1;
			parsedQuestions[q.id]={
				type:'enum_written',
				count,
				correctAnswers:parsed.correctAnswers,
				props:parsed.props,
				questionaireId:q.questionaireId||null
			};

			let inputsHTML='';
			for(let i=0;i<count;i++){
				inputsHTML+=`
					<div class="sgml-enum-row">
						<span>${i+1}.</span>
						<input type="text" class="sgml-text-input input_${q.id}" placeholder="Answer ${i+1}" autocomplete="off">
					</div>`;
			}

			return`
				<div class="sgml-qblock" id="${q.id}">
					<div class="sgml-qtitle">${qHTML}</div>
					<div class="sgml-inputs">${inputsHTML}</div>
					${buildQuestionControls({...q,checkFunction:'checkEnumWrittenAnswer'},'Check Answers')}
				</div>`;
		}

		function parseQuestionaireQuestion(component,questionaireId){
			const typeAttr=readSGMLAttribute(component.open,'type');
			const requestedType=String(typeAttr.value||'').trim().toLowerCase();
			const typeMap={
				choices:'choices',
				multiplechoice:'choices',
				mcq:'choices',
				fillin:'fillin',
				fill:'fillin',
				enumeration:'enumeration',
				enum:'enumeration'
			};
			const type=typeMap[requestedType];
			if(!type)return{error:`Unsupported question type: ${requestedType||'(missing type)'}`};

			const qNode=extractChildren(component.content,'q',false).children[0];
			if(!qNode)return{error:'A <question> needs one <q>...</q> prompt.'};
			const optionParts=extractChildren(component.content,'opt',false).children.map(item=>splitOptionExplanation(item.content));
			const options=optionParts.map(item=>item.text);
			const optionExplanations=optionParts.map(item=>item.explanation);
			const answerNodes=extractChildren(component.content,'ans',false).children;
			const answersRaw=answerNodes.map(item=>item.content).join(',');
			const parsed=answerNodes.length
				?parsePropsAndAnswers(answersRaw,options)
				:{props:{case:false,ignoreWhitespace:false,ignoreNewline:false,ignoreSpace:false,inorder:false,count:null,type:null},correctAnswers:[]};

			const caseAttr=readSGMLAttribute(component.open,'caseSensitive');
			const oldCaseAttr=readSGMLAttribute(component.open,'case');
			const whitespaceAttr=readSGMLAttribute(component.open,'ignoreWhitespace');
			const newlineAttr=readSGMLAttribute(component.open,'ignoreNewline');
			const spaceAttr=readSGMLAttribute(component.open,'ignoreSpace');
			const inorderAttr=readSGMLAttribute(component.open,'inorder');
			const countAttr=readSGMLAttribute(component.open,'count');
			const orderAttr=readSGMLAttribute(component.open,'order');
			const modeAttr=readSGMLAttribute(component.open,'mode');
			const enumTypeAttr=readSGMLAttribute(component.open,'enumType');

			if(caseAttr.present)parsed.props.case=readSGMLBooleanAttribute(component.open,'caseSensitive');
			else if(oldCaseAttr.present)parsed.props.case=readSGMLBooleanAttribute(component.open,'case');
			if(whitespaceAttr.present)parsed.props.ignoreWhitespace=readSGMLBooleanAttribute(component.open,'ignoreWhitespace');
			if(newlineAttr.present)parsed.props.ignoreNewline=readSGMLBooleanAttribute(component.open,'ignoreNewline');
			if(spaceAttr.present)parsed.props.ignoreSpace=readSGMLBooleanAttribute(component.open,'ignoreSpace');
			if(inorderAttr.present)parsed.props.inorder=readSGMLBooleanAttribute(component.open,'inorder');
			if(countAttr.present){
				const count=Number.parseInt(countAttr.value,10);
				if(Number.isFinite(count)&&count>0)parsed.props.count=count;
			}
			const enumMode=String(modeAttr.value||enumTypeAttr.value||'').trim().toLowerCase();
			if(orderAttr.present&&readSGMLBooleanAttribute(component.open,'order'))parsed.props.type='order';
			if(enumMode==='order')parsed.props.type='order';

			return{
				id:`sgmlq${questionCounter++}`,
				type,
				questionRaw:qNode.content,
				options,
				optionExplanations,
				correctAnswers:parsed.correctAnswers,
				props:parsed.props,
				preparsed:true,
				suppressIndividualCheck:true,
				questionaireId
			};
		}

		function extractQuestionaireQuestions(source,questionaireId,checkerToggle){
			const questions=[];
			const errors=[];
			let cursor=0;
			while(cursor<source.length){
				const found=findTagStart(source,'question',cursor);
				if(!found)break;
				const matched=findMatchingTag(source,'question',found.end,true);
				if(!matched){errors.push('An opening <question> has no closing </question>.');break;}
				const parsed=parseQuestionaireQuestion({open:found.open,content:matched.content},questionaireId);
				if(parsed.error)errors.push(parsed.error);
				else{parsed.checkerToggle=!!checkerToggle;questions.push(parsed);}
				cursor=matched.end;
			}
			return{questions,errors};
		}

		// A <question> outside <questionaires> behaves like the compact
		// <Choices:(...)[...]{...}> syntax: it renders on its own with its own
		// Check button and is not part of any questionnaire progress group.
		function buildStandaloneQuestionHTML(component){
			const parsed=parseQuestionaireQuestion({open:component.open,content:component.content||''},null);
			if(parsed.error){
				return `<div class="sgml-notebook-error"><strong>Question error.</strong> ${escapeHTMLText(parsed.error)}</div>`;
			}
			parsed.suppressIndividualCheck=false;
			parsed.questionaireId=null;
			return buildQuestionUI(parsed);
		}

		function buildQuestionairesHTML(component){
			const id=`sgml-questionaires-${questionaireCounter++}`;
			const toggleAttr=readSGMLAttribute(component.open,'checkertoggle');
			const hasCheckerToggle=toggleAttr.present;
			// Bare `checkertoggle` starts OFF (one shared Check Answers button, as before).
			// `checkertoggle:on` (or true/yes/1) starts with every question's own Checker.
			const checkerStartsOn=hasCheckerToggle&&/^(?:on|true|yes|1)$/i.test(String(toggleAttr.value).trim());
			const extracted=extractQuestionaireQuestions(component.content||'',id,hasCheckerToggle);
			// randorder: show the questions in a new random order on every render/load.
			// Question ids and answer data are unaffected, so checking and progress still work.
			const randomOrder=readSGMLBooleanAttribute(component.open,'randorder');
			if(randomOrder){
				const list=extracted.questions;
				for(let i=list.length-1;i>0;i--){
					const j=Math.floor(Math.random()*(i+1));
					[list[i],list[j]]=[list[j],list[i]];
				}
			}
			const questionHTML=extracted.questions.map((question,index)=>{
				if(!randomOrder)return buildQuestionUI(question);
				// Typed numbers ("1.", "Q2)") would move with the shuffled question, so drop
				// them and show the position the question now has instead.
				question.questionRaw=String(question.questionRaw||'').replace(/^(\s*)(?:Q(?:uestion)?\s*)?\d+\s*[.):]\s*/i,'$1');
				return buildQuestionUI(question).replace('<div class="sgml-qtitle">',`<div class="sgml-qtitle"><span class="sgml-qnum">${index+1}.</span> `);
			}).join('');
			const attrs=readSGMLAttribute(component.open,'requiredCompletion');
			let requiredCompletion=extracted.questions.length;
			if(attrs.present){
				const value=String(attrs.value||'').trim().toLowerCase();
				if(/^(?:false|0|no|off)$/.test(value))requiredCompletion=0;
				else if(value&&Number.isFinite(Number(value)))requiredCompletion=Math.max(0,Math.min(extracted.questions.length,Math.floor(Number(value))));
			}
			const questionIds=extracted.questions.map(question=>question.id).join(',');
			const errorsHTML=extracted.errors.map(error=>`<div class="sgml-questionaires-error">${escapeHTMLText(error)}</div>`).join('');
			return `
				<section class="sgml-questionaires${hasCheckerToggle?' sgml-has-checker-toggle':''}${checkerStartsOn?' sgml-checker-individual':''}" id="${id}" data-question-ids="${questionIds}" data-total="${extracted.questions.length}" data-required-completion="${requiredCompletion}">
					${hasCheckerToggle?`<label class="sgml-checker-toggle" title="On: every question has its own Checker. Off: one Check Answers button for the whole group."><input type="checkbox" class="sgml-checker-toggle-input" onchange="toggleQuestionaireChecker('${id}',this.checked)"${checkerStartsOn?' checked':''}><span class="sgml-checker-toggle-track" aria-hidden="true"><span class="sgml-checker-toggle-knob"></span></span><span class="sgml-checker-toggle-text">Checker per question</span></label>`:''}
					<div class="sgml-questionaires-progress">
						<div class="sgml-questionaires-progress-track" role="progressbar" aria-label="Questionnaire progress" aria-valuemin="0" aria-valuemax="${extracted.questions.length}" aria-valuenow="0"><div class="sgml-questionaires-progress-fill"></div></div>
						<span class="sgml-questionaires-progress-label">0 / ${extracted.questions.length} · 0%</span>
					</div>
					<div class="sgml-questionaires-body">${questionHTML||'<p class="sgml-questionaires-empty">No valid questions were found in this questionnaire.</p>'}${errorsHTML}</div>
					<div class="sgml-questionaires-actions"><button class="sgml-questionaires-check" id="check_${id}" type="button" onclick="checkQuestionaireAnswers('${id}')">Check Answers</button><span class="sgml-questionaires-feedback" aria-live="polite"></span></div>
				</section>`;
		}

		function normalizeComponentSource(source){
			let text=String(source||'').replace(/\r\n?/g,'\n');
			const lines=text.split('\n');
			while(lines.length&&lines[0].trim()==='')lines.shift();
			while(lines.length&&lines[lines.length-1].trim()==='')lines.pop();
			const indents=lines
				.filter(line=>line.trim())
				.map(line=>{
					const match=line.match(/^[ 	]*/);
					return match?match[0].replace(/	/g,'    ').length:0;
				});
			const minIndent=indents.length?Math.min(...indents):0;
			if(!minIndent)return lines.join('\n');
			return lines.map(line=>{
				let spaces=0;
				let i=0;
				while(i<line.length&&spaces<minIndent){
					if(line[i]==='	')spaces+=4;
					else if(line[i]===' ')spaces++;
					else break;
					i++;
				}
				return line.slice(i);
			}).join('\n');
		}

		window.__sgmlInfoStore={};
		let sgmlInfoIdCounter=0;
		let openInfoPanels=[];

		function getInfoStore(){
			if(!window.__sgmlInfoStore)window.__sgmlInfoStore={};
			return window.__sgmlInfoStore;
		}

		function parseComponentAttributes(tag){
			const attrs={};
			if(!tag)return attrs;

			const names=['title','bg','col'];

			names.forEach(name=>{
				const quoted=tag.match(
					new RegExp(`${name}\\s*:\\s*"([^"]*)"`,'i')
				);

				if(quoted){
					attrs[name]=quoted[1];
					return;
				}

				const single=tag.match(
					new RegExp(`${name}\\s*:\\s*'([^']*)'`,'i')
				);

				if(single){
					attrs[name]=single[1];
					return;
				}

				const plain=tag.match(
					new RegExp(`${name}\\s*:\\s*([^\\s>]*)`,'i')
				);

				if(plain)attrs[name]=plain[1];
			});

			return attrs;
		}

		function buildInfoHTML(component){
			const id=`sgml-info-${sgmlInfoIdCounter++}`;
			const attrs=parseComponentAttributes(component.open||'');
			const title=attrs.title||'Information';
			const bg=attrs.bg||'';
			const col=attrs.col||'';

			// Render the contents through the same component pipeline used by the
			// document itself. The resulting HTML is stored instead of inserted at
			// the marker, keeping the content isolated until the panel is opened.
			const rendered=renderICBPlaceholders(
				renderTopLevelWithComponents(component.content||''),
				window.__sgmlICBBlocks||[]
			);

			getInfoStore()[id]={
				content:rendered,
				title,
				bg,
				col
			};

			return`
				<span class="sgml-info-wrap" data-info-id="${escapeHTMLAttribute(id)}">
					<button
						type="button"
						class="sgml-info-trigger"
						aria-label="${escapeHTMLAttribute(title)}"
						aria-expanded="false"
					>ⓘ</button>
				</span>`;
		}

		function closeInfoPanel(wrap=null){
			if(!openInfoPanels.length){
				openInfoWrap=null;
				return;
			}

			const startIndex=wrap
				?openInfoPanels.findIndex(entry=>entry.wrap===wrap)
				:0;
			if(startIndex<0)return;

			const closing=openInfoPanels.splice(startIndex).reverse();
			closing.forEach(entry=>{
				const body=entry.panel&&entry.panel.querySelector('.sgml-info-body');
				if(body&&typeof body.__sgmlArrowCleanup==='function')body.__sgmlArrowCleanup();
				if(entry.panel&&entry.panel.parentNode)entry.panel.parentNode.removeChild(entry.panel);
				const button=entry.wrap&&entry.wrap.querySelector('.sgml-info-trigger');
				if(button)button.setAttribute('aria-expanded','false');
			});

			openInfoWrap=openInfoPanels.length
				?openInfoPanels[openInfoPanels.length-1].wrap
				:null;
		}

		function positionInfoPanel(wrap,panel){
			const rect=wrap.getBoundingClientRect();
			const scrollX=window.scrollX||window.pageXOffset||0;
			const scrollY=window.scrollY||window.pageYOffset||0;
			const margin=8;
			const viewportWidth=window.innerWidth;
			const viewportHeight=window.innerHeight;
			const width=Math.min(340,Math.max(200,viewportWidth-20));

			panel.style.width=`${width}px`;
			panel.style.left=`${rect.left+scrollX}px`;
			panel.style.top=`${rect.bottom+scrollY+8}px`;

			requestAnimationFrame(()=>{
				const panelRect=panel.getBoundingClientRect();
				let left=rect.left+scrollX;
				let top=rect.bottom+scrollY+8;

				if(panelRect.right>viewportWidth-margin){
					left-=panelRect.right-(viewportWidth-margin);
				}

				if(left<margin)left=margin;

				if(panelRect.bottom>viewportHeight-margin&&rect.top>panelRect.height+margin){
					top=rect.top+scrollY-panelRect.height-8;
				}

				panel.style.left=`${left}px`;
				panel.style.top=`${top}px`;

				const arrowLeft=Math.max(
					8,
					Math.min(
						panelRect.width-20,
						rect.left+rect.width/2-left-4
					)
				);

				panel.style.setProperty('--sgml-info-arrow-left',`${arrowLeft}px`);
			});
		}

		function toggleInfoPanel(button){
			const wrap=button.closest('.sgml-info-wrap');
			if(!wrap)return;

			if(openInfoPanels.some(entry=>entry.wrap===wrap)){
				closeInfoPanel(wrap);
				return;
			}

			const parentPanel=wrap.closest('.sgml-info-panel');
			if(parentPanel){
				const parentIndex=openInfoPanels.findIndex(entry=>entry.panel===parentPanel);
				if(parentIndex>=0&&openInfoPanels[parentIndex+1]){
					closeInfoPanel(openInfoPanels[parentIndex+1].wrap);
				}else if(parentIndex<0)closeInfoPanel();
			}else closeInfoPanel();

			const id=wrap.dataset.infoId;
			const stored=getInfoStore()[id];
			if(stored===undefined)return;

			const panel=document.createElement('div');
			panel.className='sgml-info-panel';
			panel.setAttribute('role','dialog');
			panel.setAttribute('aria-label',stored.title||'Information');

			if(stored.bg){
				panel.style.setProperty('--sgml-info-bg',stored.bg);
			}

			if(stored.col){
				panel.style.setProperty('--sgml-info-col',stored.col);
			}

			const header=document.createElement('div');
			header.className='sgml-info-header';
			header.textContent=stored.title||'Information';

			const body=document.createElement('div');
			body.className='sgml-info-body';
			body.innerHTML=stored.content||'';

			panel.appendChild(header);
			panel.appendChild(body);
			document.body.appendChild(panel);

			wrap._sgmlInfoPanel=panel;
			button.setAttribute('aria-expanded','true');
			openInfoPanels.push({wrap,panel});
			openInfoWrap=wrap;

			positionInfoPanel(wrap,panel);
			initializeSGMLTarget(body);
		}

		function setupInfoPanels(){
			document.querySelectorAll('.sgml-info-trigger').forEach(button=>{
				if(button.dataset.bound==='true')return;
				button.dataset.bound='true';

				button.addEventListener('click',event=>{
					event.preventDefault();
					event.stopPropagation();
					toggleInfoPanel(button);
				});
			});
		}

		document.addEventListener('click',event=>{
			const clickedWrap=event.target.closest('.sgml-info-wrap');
			if(clickedWrap&&openInfoPanels.some(entry=>entry.wrap===clickedWrap))return;

			const clickedPanel=event.target.closest('.sgml-info-panel');
			if(clickedPanel){
				const index=openInfoPanels.findIndex(entry=>entry.panel===clickedPanel);
				if(index>=0){
					if(index<openInfoPanels.length-1)closeInfoPanel(openInfoPanels[index+1].wrap);
					return;
				}
			}

			closeInfoPanel();
		});

		document.addEventListener('keydown',event=>{
			if(event.key==='Escape'&&openInfoPanels.length){
				closeInfoPanel(openInfoPanels[openInfoPanels.length-1].wrap);
			}
		});

		function renderEmbeddedSGML(source){
			return renderTopLevelWithComponents(String(source||''));
		}

		function stripUnsafeSGML(str){
			if(!str)return'';

			return String(str)
				.replace(/<(iframe|object|embed|portal|frame|frameset|applet)\b[^>]*>[\s\S]*?<\/\1\s*>/gi,'')
				.replace(/<(iframe|object|embed|portal|frame|frameset|applet)\b[^>]*\/?>/gi,'')
				.replace(/<\/(iframe|object|embed|portal|frame|frameset|applet)\s*>/gi,'');
		}

        // Treat each <js> body as opaque JavaScript source. The code itself is
        // evaluated here and is never passed to SGML, ICB, or Markdown parsers.
        // Only the returned value replaces the block; that returned value then
        // enters the normal document pipeline exactly once.
        function evaluateJSAsSourceText(source){
            try{
                const evaluate=new Function(
                    '"use strict"; return (() => {\n'+String(source||'')+'\n})();'
                );
                const value=evaluate();
                return value===undefined||value===null?'':String(value);
            }catch(error){
                console.error('SGML <js> execution failed:',error);
                const message=error&&error.message?error.message:String(error);
                return `JavaScript error: ${message}`;
            }
        }

        function expandJSBlocks(source){
            let expanded=String(source||'');
            let cursor=0;
            let executions=0;
            const maxExecutions=1000;

            while(true){
                const block=findNextJSBlock(expanded,cursor);
                if(!block)break;

                if(++executions>maxExecutions){
                    console.error(`SGML <js> expansion stopped after ${maxExecutions} executions.`);
                    break;
                }

                const code=expanded.slice(block.bodyStart,block.closeIndex);
                const replacement=evaluateJSAsSourceText(code);
                expanded=expanded.slice(0,block.index)+replacement+expanded.slice(block.end);

                // Start at the replacement position so any <js> source emitted
                // by a block is handled in source order as well.
                cursor=block.index;
            }

            return expanded;
        }

		function parseTreeNodeContent(content){
			const extracted=extractChildren(content,'bh',true);
			const ownContent=removeSpans(
				content,
				extracted.spans
			);

			return{
				content:renderEmbeddedSGML(ownContent),
				children:extracted.children.map(branch=>
					parseTreeNodeContent(branch.content)
				)
			};
		}

		function renderTreeComponent(content){
			return parseTreeNodeContent(content);
		}

		function createTreeNode(nodeData){
			const node=document.createElement('div');
			node.className='sgml-tree-node';

			const card=document.createElement('div');
			card.className='sgml-tree-card';

			const cardContent=document.createElement('div');
			cardContent.className='sgml-tree-card-content';
			cardContent.innerHTML=nodeData.content||'<p>Empty node.</p>';

			card.appendChild(cardContent);
			node.appendChild(card);

			const childData=nodeData.children||[];

			if(childData.length){
				card.classList.add('has-children');

				const children=document.createElement('div');
				children.className='sgml-tree-children';

				childData.forEach(data=>{
					const child=document.createElement('div');
					child.className='sgml-tree-child';
					child.appendChild(createTreeNode(data));
					children.appendChild(child);
				});

				node.appendChild(children);

			}

			return node;
		}

		function resizeTreeToContent(tree){
			if(!tree)return;

			const layer=tree.querySelector('.sgml-tree-nodes');
			if(!layer)return;

			tree.style.width='max-content';
			tree.style.height='auto';

			const layerRect=layer.getBoundingClientRect();
			const treeRect=tree.getBoundingClientRect();
			const width=Math.max(680,Math.ceil(layerRect.width+60));
			const height=Math.max(190,Math.ceil(layerRect.height+60));

			tree.style.width=`${width}px`;
			tree.style.height=`${height}px`;
		}

		function updateTreeConnections(tree){
			if(!tree)return;

			const svg=tree.querySelector('.sgml-tree-svg');
			if(!svg)return;

			resizeTreeToContent(tree);
	
			const treeRect=tree.getBoundingClientRect();
			const width=Math.max(680,tree.clientWidth);
			const height=Math.max(190,tree.clientHeight);

			svg.setAttribute('width',width);
			svg.setAttribute('height',height);
			svg.setAttribute('viewBox',`0 0 ${width} ${height}`);
			svg.innerHTML='';

			const makePath=d=>{
				const path=document.createElementNS(
					'http://www.w3.org/2000/svg',
					'path'
				);
				path.classList.add('sgml-tree-path');
				path.setAttribute('d',d);
				svg.appendChild(path);
			};

			tree.querySelectorAll('.sgml-tree-node.expanded').forEach(parent=>{
				const parentCard=parent.querySelector(':scope > .sgml-tree-card');
				const childrenWrap=parent.querySelector(':scope > .sgml-tree-children');

				if(!parentCard||!childrenWrap)return;

				const childNodes=[...childrenWrap.querySelectorAll(':scope > .sgml-tree-child > .sgml-tree-node')];
				if(!childNodes.length)return;

				const parentRect=parentCard.getBoundingClientRect();
				const parentX=parentRect.left+parentRect.width/2-treeRect.left;
				const parentY=parentRect.bottom-treeRect.top;

				const childPoints=childNodes.map(child=>{
					const card=child.querySelector(':scope > .sgml-tree-card');
					const rect=card.getBoundingClientRect();
					return{
						x:rect.left+rect.width/2-treeRect.left,
						y:rect.top-treeRect.top
					};
				});

				const childY=Math.min(...childPoints.map(point=>point.y));
				const minX=Math.min(...childPoints.map(point=>point.x));
				const maxX=Math.max(...childPoints.map(point=>point.x));
				const busY=parentY+Math.max(24,(childY-parentY)*0.42);

				makePath(`M ${parentX} ${parentY} C ${parentX} ${parentY+12}, ${parentX} ${busY-12}, ${parentX} ${busY}`);
				makePath(`M ${minX} ${busY} L ${maxX} ${busY}`);

				childPoints.forEach(point=>{
					makePath(`M ${point.x} ${busY} C ${point.x} ${busY+12}, ${point.x} ${point.y-12}, ${point.x} ${point.y}`);
				});
			});
		}

		function buildTreeHTML(block){
			const treeData=renderTreeComponent(block.content);

			const container=document.createElement('div');
			container.className='sgml-visual sgml-tree-visual';
			container.style.height='320px';
			container.dataset.resizeBound='false';

			const header=document.createElement('div');
			header.className='sgml-visual-header';
			header.textContent='Tree Graph';

			const visualContent=document.createElement('div');
			visualContent.className='sgml-visual-content sgml-tree-canvas';

			const tree=document.createElement('div');
			tree.className='sgml-tree';

			const svg=document.createElementNS(
				'http://www.w3.org/2000/svg',
				'svg'
			);
			svg.classList.add('sgml-tree-svg');

			const nodeLayer=document.createElement('div');
			nodeLayer.className='sgml-tree-nodes';
			nodeLayer.appendChild(createTreeNode(treeData));

			tree.appendChild(svg);
			tree.appendChild(nodeLayer);
			visualContent.appendChild(tree);

			const footer=document.createElement('div');
			footer.className='sgml-visual-footer';
			footer.title='Drag to resize';
			footer.setAttribute('aria-label','Resize tree');

			container.appendChild(header);
			container.appendChild(visualContent);
			container.appendChild(footer);

			return container.outerHTML;
		}


		function setupVisualResize(container,footer){
			if(!container||!footer||footer.dataset.bound==='true')return;
			footer.dataset.bound='true';

			let dragging=false;
			let startY=0;
			let startHeight=320;
			let pointerId=null;

			const onMove=event=>{
				if(!dragging)return;
				if(pointerId!==null&&event.pointerId!==pointerId)return;

				const delta=event.clientY-startY;
				const maxHeight=Math.max(180,window.innerHeight-32);
				const height=Math.max(180,Math.min(maxHeight,startHeight+delta));

				container.style.height=`${height}px`;
			};

			const end=event=>{
				if(pointerId!==null&&event.pointerId!==pointerId)return;

				dragging=false;
				footer.classList.remove('dragging');

				if(footer.releasePointerCapture&&pointerId!==null){
					try{
						if(footer.hasPointerCapture(pointerId)){
							footer.releasePointerCapture(pointerId);
						}
					}catch(_){}
				}

				pointerId=null;
				window.removeEventListener('pointermove',onMove);
				window.removeEventListener('pointerup',end);
				window.removeEventListener('pointercancel',end);

				document.querySelectorAll('.sgml-tree').forEach(updateTreeConnections);
			};

			footer.addEventListener('pointerdown',event=>{
				event.preventDefault();

				dragging=true;
				startY=event.clientY;
				startHeight=container.getBoundingClientRect().height;
				pointerId=event.pointerId;
				footer.classList.add('dragging');

				if(footer.setPointerCapture){
					try{footer.setPointerCapture(pointerId)}catch(_){}
				}

				window.addEventListener('pointermove',onMove);
				window.addEventListener('pointerup',end);
				window.addEventListener('pointercancel',end);
			});
		}

		function setupLineComponent(container){
			if(!container||container.dataset.lineBound==='true')return;
			container.dataset.lineBound='true';

			const nodes=[...container.querySelectorAll('.sgml-line-node')];
			const rail=container.querySelector('.sgml-line-rail');
			const line=container.querySelector('.sgml-line');
			const end=container.querySelector('.sgml-line-end');

			if(!nodes.length||!rail||!line)return;

			let visible=1;

			function refresh(){
				nodes.forEach((node,index)=>{
					const shown=index<visible;
					const current=shown&&index===visible-1&&index<nodes.length-1;

					node.classList.toggle('visible',shown);
					node.classList.toggle('current',current);
				});

				if(end){
					end.classList.toggle('visible',visible===nodes.length);
				}

				requestAnimationFrame(()=>{
					const last=nodes[visible-1];

					if(last){
						rail.style.bottom=`${Math.max(
							0,
							line.scrollHeight-last.offsetTop-last.offsetHeight+8
						)}px`;
					}
				});
			}

			nodes.forEach((node,index)=>{
				const title=node.querySelector('.sgml-line-title');
				if(!title)return;

				title.addEventListener('click',()=>{
					if(index>=visible)return;

					if(index===visible-1){
						if(visible<nodes.length)visible++;
					}else{
						visible=index+1;
					}

					refresh();
				});
			});

			refresh();
		}

		function setupTreeComponent(container){
			if(!container)return;

			const tree=container.querySelector('.sgml-tree');
			if(!tree)return;

			tree.querySelectorAll('.sgml-tree-node').forEach(node=>{
				const card=node.querySelector(':scope > .sgml-tree-card');
				const children=node.querySelector(':scope > .sgml-tree-children');

				if(!card||!children||card.dataset.bound==='true')return;

				card.dataset.bound='true';

				card.addEventListener('click',event=>{
					if(event.target.closest('button,a,input,textarea,select'))return;

					const expanding=!node.classList.contains('expanded');

					if(!expanding){
						children.querySelectorAll('.sgml-tree-node.expanded').forEach(descendant=>{
							descendant.classList.remove('expanded');
							const descendantCard=descendant.querySelector(':scope > .sgml-tree-card');
							if(descendantCard)descendantCard.classList.remove('expanded');
						});
					}

					node.classList.toggle('expanded',expanding);
					card.classList.toggle('expanded',expanding);

					requestAnimationFrame(()=>{
						resizeTreeToContent(tree);
						updateTreeConnections(tree);
					});
				});
			});

			requestAnimationFrame(()=>{
				resizeTreeToContent(tree);
				updateTreeConnections(tree);
			});
		}

		function setupVisualComponents(){
			document.querySelectorAll('.sgml-tree-visual,.sgml-line-visual').forEach(container=>{
				const footer=container.querySelector('.sgml-visual-footer');
				if(footer)setupVisualResize(container,footer);
			});

			document.querySelectorAll('.sgml-tree-visual').forEach(setupTreeComponent);
			document.querySelectorAll('.sgml-line-visual').forEach(setupLineComponent);
		}

		function parseLineNodes(content){
			const extracted=extractChildren(content,'node',false);

			return extracted.children.map(node=>{
				return{
					title:getAttributeFromTag(node.open,'title')||'Node',
					content:node.content
				};
			});
		}

		function getAttributeFromTag(tag,name){
			const double=tag.match(
				new RegExp(`${name}\\s*:\\s*"([^"]*)"`,`i`)
			);

			if(double)return double[1];

			const single=tag.match(
				new RegExp(`${name}\\s*:\\s*'([^']*)'`,`i`)
			);

			if(single)return single[1];

			const plain=tag.match(
				new RegExp(`${name}\\s*:\\s*([^\\s>]*)`,`i`)
			);

			return plain?plain[1]:'';
		}

		function buildLineHTML(block){
			const items=parseLineNodes(block.content);

			const container=document.createElement('div');
			container.className='sgml-visual sgml-line-visual';
			container.style.height='320px';
			container.dataset.resizeBound='false';

			const header=document.createElement('div');
			header.className='sgml-visual-header';
			header.textContent='Line Node';

			const visualContent=document.createElement('div');
			visualContent.className='sgml-visual-content sgml-line-canvas';

			const line=document.createElement('div');
			line.className='sgml-line';

			const rail=document.createElement('div');
			rail.className='sgml-line-rail';
			line.appendChild(rail);

			items.forEach((item,index)=>{
				const node=document.createElement('div');
				node.className='sgml-line-node';

				const title=document.createElement('button');
				title.type='button';
				title.className='sgml-line-title';
				title.textContent=item.title||`Node ${index+1}`;

				const content=document.createElement('div');
				content.className='sgml-line-content';
				content.innerHTML=renderEmbeddedSGML(item.content);

				node.appendChild(title);
				node.appendChild(content);
				line.appendChild(node);
			});

			const end=document.createElement('div');
			end.className='sgml-line-end';
			end.textContent='End';
			line.appendChild(end);

			visualContent.appendChild(line);

			const footer=document.createElement('div');
			footer.className='sgml-visual-footer';
			footer.title='Drag to resize';
			footer.setAttribute('aria-label','Resize line node');

			container.appendChild(header);
			container.appendChild(visualContent);
			container.appendChild(footer);

			return container.outerHTML;
		}


		function extractCustomComponents(text){
			const components=[];
			const spans=[];
			let cursor=0;

			while(cursor<text.length){
				const candidates=[];

				[
					'info','root','line','spoiler','encircle',
					'flashcards','notebox','checklist','glossary','quickreview','cornell','questionaires','question','procedure'
				].forEach(tag=>{
					const found=findTagStart(text,tag,cursor);
					if(found)candidates.push({...found,tag});
				});

				if(!candidates.length)break;
				candidates.sort((a,b)=>a.index-b.index);
				const found=candidates[0];

				// Component contents may contain another instance of the same
				// component (notably <info> inside <info>). Match the real closing
				// tag instead of prematurely ending at the first nested close.
				const matched=found.tag==='js'
					?findJSClosingTag(text,found.end)
					:findMatchingTag(text,found.tag,found.end,true);
				if(!matched){
					cursor=found.end;
					continue;
				}

				components.push({
					type:found.tag,
					open:found.open,
					content:matched.content,
					index:found.index,
					end:matched.end
				});

				spans.push({start:found.index,end:matched.end});
				cursor=matched.end;
			}

			return{components,spans};
		}

		function extractImportedDocxWrapper(source){
			const text=String(source||'');
			const opening=text.match(/^\s*(<div\b(?=[^>]*\bclass\s*=\s*["'][^"']*\bsgml-imported-document\b[^"']*\bsgml-imported-docx\b[^"']*["'])[^>]*>)/i);
			if(!opening)return null;
			const closeIndex=text.toLowerCase().lastIndexOf('</div>');
			if(closeIndex<opening[0].length||text.slice(closeIndex+6).trim())return null;
			let content=text.slice(opening[0].length,closeIndex);
			let styleBlock='';
			content=content.replace(/<style\b[^>]*data-sgml-docx-styles[^>]*>[\s\S]*?<\/style\s*>/i,style=>{
				styleBlock=style;
				return'';
			});
			return{openTag:opening[1],content,styleBlock};
		}

		function renderTopLevelWithComponents(text){
			// Imported DOCX content arrives in an HTML wrapper. Passing that outer
			// <div> straight to Marked makes the entire document an opaque HTML block,
			// so Markdown and SGML tags inside it never reach the normal renderer.
			// Peel the trusted converter wrapper off, render its content normally,
			// then restore the wrapper and Word style sheet around the rendered DOM.
			const importedDocx=extractImportedDocxWrapper(text);
			if(importedDocx){
				const renderedContent=renderTopLevelWithComponents(importedDocx.content);
				return importedDocx.styleBlock+importedDocx.openTag+renderedContent+'</div>';
			}
			text=maskLiteralStrings(text);
			const extracted=extractCustomComponents(text);
			let rebuilt='';
			let cursor=0;
			const blocks=[];
			const inline=[];

			extracted.components.forEach(component=>{
				rebuilt+=text.slice(cursor,component.index);

				const blockEncircle=component.type==='encircle'&&encircleNeedsBlockLayout(component.content||'');
				if(component.type==='info'||component.type==='spoiler'||(component.type==='encircle'&&!blockEncircle)){
					const index=inline.length;
					inline.push(component);
					rebuilt+=`\uE210SGMLINLINE${index}\uE211`;
				}else{
					const index=blocks.length;
					blocks.push(component);
					rebuilt+=`\n\n<div data-sgml-block-slot="${index}"></div>\n\n`;
				}
				cursor=component.end;
			});

			rebuilt+=text.slice(cursor);

			const bookmarkStore=[];
			rebuilt=extractBookmarkTags(rebuilt,bookmarkStore);

			const qResult=parseQuestionBlocks(rebuilt);
			let result=renderMarkdown(qResult.processedText);

			qResult.questions.forEach(q=>{
				result=result.replace(`%%QBLOCKTOKEN${q.id}%%`,buildQuestionUI(q));
			});

			inline.forEach((component,index)=>{
				let html='';
				if(component.type==='info')html=buildInfoHTML(component);
				else if(component.type==='spoiler')html=buildSpoilerHTML(component);
				else if(component.type==='encircle')html=buildEncircleHTML(component);
				result=result.replace(`\uE210SGMLINLINE${index}\uE211`,html);
			});

			blocks.forEach((component,index)=>{
				let html='';
				if(component.type==='root')html=buildTreeHTML({content:component.content});
				else if(component.type==='line')html=buildLineHTML({content:component.content});
				else if(component.type==='flashcards')html=buildStructuredFlashcardsHTML(component);
				else if(component.type==='notebox')html=buildNotebookBoxHTML(component);
				else if(component.type==='checklist')html=buildNotebookChecklistHTML(component);
				else if(component.type==='glossary')html=buildNotebookGlossaryHTML(component);
				else if(component.type==='quickreview')html=buildQuickReviewHTML(component);
				else if(component.type==='cornell')html=buildCornellNotesHTML(component);
				else if(component.type==='questionaires')html=buildQuestionairesHTML(component);
				else if(component.type==='question')html=buildStandaloneQuestionHTML(component);
				else if(component.type==='procedure')html=buildProcedureHTML(component);
				else if(component.type==='encircle')html=buildEncircleHTML(component,true);
				result=result.replace(`<div data-sgml-block-slot="${index}"></div>`,html);
			});

			bookmarkStore.forEach((open,index)=>{
				result=result.replace(`<div data-sgml-bookmark-slot="${index}"></div>`,()=>buildBookmarkAnchorHTML(open));
			});

			return result;
		}

		function renderICBPlaceholders(str,blocks){
			if(!str||!blocks||!blocks.length)return str;

			return str.replace(
				/\uE100SGMLICB(\d+)\uE101/g,
				(_,index)=>{
					const i=Number(index);

					if(!blocks[i])return'';

					return`<div class="sgml-icb-slot" data-icb-index="${i}"></div>`;
				}
			);
		}


		function* prepareSGMLRenderSteps(sgmlContent,{resetState=false}={}){
            // <sgmlCopy>/<sgmlPaste> and <terminalCode>/<terminalOutput> bodies are
            // opaque, so they are handled before <js> runs (see sgml-extensions.js).
            // <js> source is then fully removed before every document parser runs.
            // Only its returned value is inserted into the ordinary SGML pipeline.
            if(resetState&&typeof resetSGMLExtensionState==='function')resetSGMLExtensionState();
            sgmlContent=typeof preprocessSGMLExtensions==='function'
                ?preprocessSGMLExtensions(String(sgmlContent||''),expandJSBlocks)
                :expandJSBlocks(String(sgmlContent||''));

            yield 'Reading your document…';

            // Literal tokens are only needed while the current source is being
            // parsed. Already-rendered DOM contains their restored values.
            sgmlLiteralStore=[];
            sgmlEscapedStore=[];

            if(resetState){
                parsedQuestions={};
                questionCounter=0;
                dictDefinitionCounter=0;
                sgmlBookmarkCounter=0;
                questionaireCounter=0;
                sgmlSpoilerIdCounter=0;
                infoCounter=0;
                sgmlInfoIdCounter=0;
                closeInfoPanel();
                openInfoWrap=null;
                openInfoPanels=[];
                window.__sgmlInfoStore={};
                window.__sgmlICBBlocks=[];
            }else{
                window.__sgmlICBBlocks=window.__sgmlICBBlocks||[];
                window.__sgmlInfoStore=window.__sgmlInfoStore||{};
            }

            // Keep ICB indices unique when adding a rendered fragment to an
            // existing document. Existing iframe blocks remain untouched.
            const icbOffset=window.__sgmlICBBlocks.length;
            const icbResult=extractICBBlocks(sgmlContent);
            if(resetState){
                window.__sgmlICBBlocks=icbResult.blocks;
            }else if(icbResult.blocks.length){
                window.__sgmlICBBlocks.push(...icbResult.blocks);
            }

            let sourceWithICB=icbResult.processedText;
            if(!resetState&&icbOffset&&icbResult.blocks.length){
                sourceWithICB=sourceWithICB.replace(
                    /\uE100SGMLICB(\d+)\uE101/g,
                    (_,index)=>`\uE100SGMLICB${Number(index)+icbOffset}\uE101`
                );
            }

            yield 'Sorting the pieces…';

            const safeSGML=stripUnsafeSGML(sourceWithICB);
            yield 'Building the pages…';
            let renderedDoc=renderTopLevelWithComponents(safeSGML);
            renderedDoc=renderICBPlaceholders(renderedDoc,window.__sgmlICBBlocks);
            return renderedDoc;
        }

		// Same work as before, but written as steps so the loading screen can
		// repaint between them. prepareSGMLRender() runs every step at once.
		function prepareSGMLRender(sgmlContent,options){
			const steps=prepareSGMLRenderSteps(sgmlContent,options);
			let next=steps.next();
			while(!next.done)next=steps.next();
			return next.value;
		}

        // Component setup, one small step at a time (see renderSGML for why).
        function* initializeSGMLTargetSteps(target){
            if(!target)return null;

            // These initializers are safe to call after fragment insertion:
            // component listeners use data-bound guards and ICB slots replace
            // themselves once initialized.
            setupArrowConnections(target);
            yield 'Connecting the arrows…';
            setupICB();
            yield 'Preparing embedded blocks…';
            setupVisualComponents();
            yield 'Drawing diagrams…';
            if(typeof setupTerminals==='function')setupTerminals(target);
            if(typeof setupProcedures==='function')setupProcedures(target);
            yield 'Warming up the terminals…';
            setupInfoPanels();
            setupConnectComponents();
            yield 'Linking the notes…';
            setupQuestionaires(target);
            setupDictionaryLinks(target);
            yield 'Getting the questions ready…';
            if(typeof setupBookmarks==='function')setupBookmarks();

            if(window.MathJax&&window.MathJax.typesetPromise){
                return window.MathJax.typesetPromise([target]).catch(error=>{
                    console.error('LaTeX rendering failed:',error);
                });
            }
            return null;
        }

        function initializeSGMLTarget(target){
            const steps=initializeSGMLTargetSteps(target);
            let next=steps.next();
            while(!next.done)next=steps.next();
            return next.value;
        }

        // Render SGML into one element without replacing the rest of the
        // document. By default only the target's contents are replaced.
        // Pass {append:true} to append instead. Question IDs and shared stores
        // remain live across fragment renders.
        function renderSGMLInto(target,sgmlContent,{append=false}={}){
            const element=typeof target==='string'
                ?document.querySelector(target)
                :target;

            if(!(element instanceof Element)){
                throw new Error('renderSGMLInto: target element was not found.');
            }

            const rendered=prepareSGMLRender(sgmlContent,{resetState:false});
            if(append){
                element.insertAdjacentHTML('beforeend',rendered);
            }else{
                // Remove only state owned by the fragment being replaced. This
                // prevents Check All Answers from retaining detached questions
                // while leaving questions elsewhere in the document intact.
                const affectedInfo=openInfoPanels.find(entry=>entry.wrap===element||element.contains(entry.wrap));
                if(affectedInfo)closeInfoPanel(affectedInfo.wrap);

                const oldQuestionNodes=[
                    ...(element.matches('.sgml-qblock[id]')?[element]:[]),
                    ...element.querySelectorAll('.sgml-qblock[id]')
                ];
                oldQuestionNodes.forEach(node=>delete parsedQuestions[node.id]);

                const oldInfoNodes=[
                    ...(element.matches('.sgml-info-wrap[data-info-id]')?[element]:[]),
                    ...element.querySelectorAll('.sgml-info-wrap[data-info-id]')
                ];
                oldInfoNodes.forEach(node=>delete window.__sgmlInfoStore[node.dataset.infoId]);

                if(window.MathJax&&window.MathJax.typesetClear){
                    window.MathJax.typesetClear([element]);
                }
                element.innerHTML=rendered;
            }

            initializeSGMLTarget(element);
            return element;
        }

        // Expose a stable API for event handlers and other runtime scripts.
        window.renderSGMLInto=renderSGMLInto;

		function renderSGMLSync(sgmlContent){
            const output=document.getElementById('sgml-output');
            if(!output)return;

            const renderedDoc=prepareSGMLRender(sgmlContent,{resetState:true});
            if(window.MathJax&&window.MathJax.typesetClear){
                window.MathJax.typesetClear([output]);
            }
            output.innerHTML=renderedDoc;
            initializeSGMLTarget(output);
		}
		window.renderSGMLSync=renderSGMLSync;

		// Renders the document behind a loading screen that is drawn inside the
		// viewer. Rendering is one long synchronous job, so it is cut into stages
		// with a repaint between them; that is what lets the screen and its
		// progress bar actually show. A newer call replaces an unfinished one.
		let renderRunId=0;
		function nextPaint(){
			return new Promise(resolve=>requestAnimationFrame(()=>setTimeout(resolve,0)));
		}
		async function renderSGML(sgmlContent){
			const output=document.getElementById('sgml-output');
			if(!output)return;
			const loader=window.SGMLLoader;
			if(!loader){renderSGMLSync(sgmlContent);return;}
			const run=++renderRunId;
			loader.show(output);
			try{
				await nextPaint();
				if(run!==renderRunId)return;

				// Stage 1 (0-60 %): read and build the document in small pieces.
				const prepare=prepareSGMLRenderSteps(sgmlContent,{resetState:true});
				let pct=4;
				let step=prepare.next();
				while(!step.done){
					loader.set(pct,step.value);
					pct+=16;
					await nextPaint();
					if(run!==renderRunId)return;
					step=prepare.next();
				}
				const renderedDoc=step.value;

				// Stage 2 (60-70 %): put the finished page in place.
				loader.set(62,'Putting everything in place…');
				await nextPaint();
				if(run!==renderRunId)return;
				if(window.MathJax&&window.MathJax.typesetClear){
					window.MathJax.typesetClear([output]);
				}
				output.innerHTML=renderedDoc;
				loader.attach(output);

				// Stage 3 (70-95 %): start the interactive parts one by one.
				const setup=initializeSGMLTargetSteps(output);
				let mathDone=null;
				pct=70;
				step=setup.next();
				while(!step.done){
					loader.attach(output);
					loader.set(pct,step.value);
					pct+=4;
					await nextPaint();
					if(run!==renderRunId)return;
					step=setup.next();
				}
				mathDone=step.value;
				loader.attach(output);

				// Stage 4: wait for math typesetting so the page is not still
				// freezing after the loading screen has gone.
				if(mathDone&&typeof mathDone.then==='function'){
					loader.set(95,'Typesetting the math…');
					await Promise.race([mathDone,new Promise(resolve=>setTimeout(resolve,6000))]);
					if(run!==renderRunId)return;
				}
				loader.set(98,'Almost there…');
			}catch(error){
				if(run===renderRunId)loader.hide();
				throw error;
			}
			if(run===renderRunId)await loader.finish();
		}

		function checkChoicesAnswer(qId){
			const q=parsedQuestions[qId];
			const selected=document.querySelector(
				`input[name="radio_${qId}"]:checked`
			);
			const fb=document.getElementById(`fb_${qId}`);

			if(!selected){
				fb.className='sgml-feedback incorrect';
				fb.textContent='Select an option.';
				return;
			}

			const selectedIdx=parseInt(selected.value,10);
			const userSelectedRaw=q.options[selectedIdx];
			const userTrueText=extractTrueText(userSelectedRaw);

			const isCorrect=q.correctAnswers.some(cRaw=>{
				const cTrueText=extractTrueText(cRaw);
				return questionAnswersMatch(userTrueText,cTrueText,q.props);
			});

			setFeedback(fb,isCorrect);
			showChoiceExplanation(qId,selectedIdx);
		}

		function checkFillinAnswer(qId){
			const q=parsedQuestions[qId];
			const input=document.getElementById(`input_${qId}`);
			const fb=document.getElementById(`fb_${qId}`);
			const userTrueText=extractTrueText(input.value,{stripMarkup:false});

			const isCorrect=q.correctAnswers.some(cRaw=>{
				const cTrueText=extractTrueText(cRaw);
				return questionAnswersMatch(userTrueText,cTrueText,q.props);
			});

			setFeedback(fb,isCorrect);
		}

		function checkEnumOrderAnswer(qId){
			const q=parsedQuestions[qId];
			const list=document.getElementById(`order_list_${qId}`);
			const fb=document.getElementById(`fb_${qId}`);
			const currentItems=[
				...list.querySelectorAll('.sgml-order-item')
			];
			if(list.closest('.sgml-questionaires'))list.dataset.touched='true';

			const userTrueList=currentItems.map(
				li=>extractTrueText(
					decodeURIComponent(li.dataset.raw)
				)
			);

			const correctTrueList=q.correctAnswers.map(
				cRaw=>extractTrueText(cRaw)
			);

			let isCorrect=userTrueList.length===correctTrueList.length;

			if(isCorrect){
				for(let i=0;i<userTrueList.length;i++){
					const u=userTrueList[i];
					const c=correctTrueList[i];

					const match=questionAnswersMatch(u,c,q.props);

					if(!match){
						isCorrect=false;
						break;
					}
				}
			}

			setFeedback(fb,isCorrect);
		}

		function checkEnumWrittenAnswer(qId){
			const q=parsedQuestions[qId];
			const inputs=[
				...document.querySelectorAll(`.input_${qId}`)
			];
			const fb=document.getElementById(`fb_${qId}`);

			const userTrueTexts=inputs
				.map(inp=>extractTrueText(inp.value,{stripMarkup:false}))
				.filter(t=>t.length>0);

			const correctTrueTexts=q.correctAnswers.map(
				cRaw=>extractTrueText(cRaw)
			);

			let isCorrect=true;

			if(userTrueTexts.length<q.count){
				isCorrect=false;
			}else if(q.props.inorder){
				for(let i=0;i<q.count;i++){
					const u=userTrueTexts[i]||'';
					const c=correctTrueTexts[i]||'';

					const match=questionAnswersMatch(u,c,q.props);

					if(!match){
						isCorrect=false;
						break;
					}
				}
			}else{
				const availableCorrect=[...correctTrueTexts];

				for(const u of userTrueTexts){
					const matchIdx=availableCorrect.findIndex(
						c=>questionAnswersMatch(u,c,q.props)
					);

					if(matchIdx!==-1)availableCorrect.splice(matchIdx,1);
					else{
						isCorrect=false;
						break;
					}
				}
			}

			setFeedback(fb,isCorrect);
		}

		function setFeedback(element,isCorrect){
			if(!element)return;
			if(isCorrect){
				element.className='sgml-feedback correct';
				element.textContent='Correct!';
			}else{
				element.className='sgml-feedback incorrect';
				element.textContent='Incorrect!';
			}
			const group=element.closest('.sgml-questionaires');
			if(group)updateQuestionaireProgress(group);
		}

		function isQuestionAnswered(qId,question){
			if(!question)return false;
			if(question.type==='choices')return !!document.querySelector(`input[name="radio_${qId}"]:checked`);
			if(question.type==='fillin'){
				const input=document.getElementById(`input_${qId}`);
				return !!(input&&input.value.trim());
			}
			if(question.type==='enum_order'){
				const list=document.getElementById(`order_list_${qId}`);
				return !!(list&&(list.dataset.touched==='true'||list.querySelectorAll('.sgml-order-item').length<=1));
			}
			if(question.type==='enum_written'){
				const values=[...document.querySelectorAll(`.input_${qId}`)].map(input=>input.value.trim());
				return values.filter(Boolean).length>=Math.max(1,question.count||1);
			}
			if(question.type==='connect')return Array.isArray(question.connections)&&question.connections.length>=question.left.length;
			return false;
		}

		function updateQuestionaireProgress(group){
			if(!group)return;
			const ids=(group.dataset.questionIds||'').split(',').filter(Boolean);
			const answered=ids.filter(id=>isQuestionAnswered(id,parsedQuestions[id])).length;
			const total=Number(group.dataset.total)||ids.length;
			const required=Number(group.dataset.requiredCompletion)||0;
			const track=group.querySelector('.sgml-questionaires-progress-track');
			const fill=group.querySelector('.sgml-questionaires-progress-fill');
			const label=group.querySelector('.sgml-questionaires-progress-label');
			if(track)track.setAttribute('aria-valuenow',String(answered));
			if(fill)fill.style.width=(total?Math.min(100,answered/total*100):0)+'%';
			if(label)label.textContent=`${answered} / ${total} · ${total?Math.round(Math.min(100,answered/total*100)):0}%`;
			const ready=answered>=required;
			const checkButton=group.querySelector('.sgml-questionaires-check');
			if(checkButton)checkButton.disabled=!ready;
			group.classList.toggle('sgml-questionaires-requirement-met',ready);
			return{answered,total,required};
		}

		function setupQuestionaires(target){
			if(!target)return;
			const groups=[...(target.matches&&target.matches('.sgml-questionaires')?[target]:[]),...target.querySelectorAll('.sgml-questionaires')];
			groups.forEach(group=>{
				if(group.dataset.progressBound==='true')return;
				group.dataset.progressBound='true';
				const refresh=()=>updateQuestionaireProgress(group);
				group.addEventListener('input',refresh);
				group.addEventListener('change',refresh);
				refresh();
			});
		}

		// Switches between one shared Check Answers button (off) and a Checker on
		// every question (on). Only a class changes, so entered answers, selected
		// options, order and any feedback already shown are kept as they are.
		function toggleQuestionaireChecker(questionaireId,on){
			const group=document.getElementById(questionaireId);
			if(!group)return;
			group.classList.toggle('sgml-checker-individual',!!on);
			const input=group.querySelector('.sgml-checker-toggle-input');
			if(input&&input.checked!==!!on)input.checked=!!on;
			const parentFeedback=group.querySelector('.sgml-questionaires-feedback');
			if(parentFeedback&&on){parentFeedback.textContent='';parentFeedback.className='sgml-questionaires-feedback';}
		}

		function checkQuestionaireAnswers(questionaireId){
			const group=document.getElementById(questionaireId);
			if(!group)return;
			const ids=(group.dataset.questionIds||'').split(',').filter(Boolean);
			const progress=updateQuestionaireProgress(group);
			if(progress&&progress.answered<progress.required){
				const parentFeedback=group.querySelector('.sgml-questionaires-feedback');
				if(parentFeedback){
					parentFeedback.className='sgml-questionaires-feedback incorrect';
					parentFeedback.textContent=`Complete ${progress.required-progress.answered} more question${progress.required-progress.answered===1?'':'s'} first.`;
				}
				return;
			}
			ids.forEach(qId=>{
				const question=parsedQuestions[qId];
				if(!question)return;
				if(question.type==='choices')checkChoicesAnswer(qId);
				else if(question.type==='fillin')checkFillinAnswer(qId);
				else if(question.type==='enum_order')checkEnumOrderAnswer(qId);
				else if(question.type==='enum_written')checkEnumWrittenAnswer(qId);
				else if(question.type==='connect')checkConnectAnswer(qId);
			});
			const correct=ids.filter(qId=>{
				const feedback=document.getElementById(`fb_${qId}`);
				return feedback&&feedback.classList.contains('correct');
			}).length;
			const parentFeedback=group.querySelector('.sgml-questionaires-feedback');
			if(parentFeedback){
				parentFeedback.className='sgml-questionaires-feedback '+(correct===ids.length&&ids.length?'correct':'incorrect');
				parentFeedback.textContent=ids.length?`${correct} / ${ids.length} correct`:'No questions to check.';
			}
			updateQuestionaireProgress(group);
		}

		function checkAllQuestions(){
			Object.keys(parsedQuestions).forEach(qId=>{
				const q=parsedQuestions[qId];

				if(q.type==='choices')checkChoicesAnswer(qId);
				else if(q.type==='fillin')checkFillinAnswer(qId);
				else if(q.type==='enum_order')checkEnumOrderAnswer(qId);
				else if(q.type==='enum_written')checkEnumWrittenAnswer(qId);
				else if(q.type==='connect')checkConnectAnswer(qId);
			});
		}

		function moveOrderItem(qId,btn,direction){
			const li=btn.closest('.sgml-order-item');
			const list=document.getElementById(`order_list_${qId}`);

			if(direction===-1&&li.previousElementSibling){
				list.insertBefore(li,li.previousElementSibling);
			}else if(direction===1&&li.nextElementSibling){
				list.insertBefore(li.nextElementSibling,li);
			}
			if(list){
				list.dataset.touched='true';
				const group=list.closest('.sgml-questionaires');
				if(group)updateQuestionaireProgress(group);
			}
		}

		function setupDragAndDrop(){
			document.querySelectorAll('.sgml-order-list').forEach(list=>{
				let draggedItem=null;

				list.addEventListener('dragstart',e=>{
					draggedItem=e.target.closest('.sgml-order-item');
					if(draggedItem)draggedItem.classList.add('dragging');
				});

				list.addEventListener('dragend',()=>{
					if(draggedItem)draggedItem.classList.remove('dragging');
					if(list.dataset.touched!==undefined){
						list.dataset.touched='true';
						const group=list.closest('.sgml-questionaires');
						if(group)updateQuestionaireProgress(group);
					}
					draggedItem=null;
				});

				list.addEventListener('dragover',e=>{
					e.preventDefault();

					const draggableElements=[
						...list.querySelectorAll('.sgml-order-item:not(.dragging)')
					];

					const afterElement=draggableElements.reduce(
						(closest,child)=>{
							const box=child.getBoundingClientRect();
							const offset=e.clientY-box.top-box.height/2;

							if(offset<0&&offset>closest.offset){
								return{offset,element:child};
							}

							return closest;
						},
						{offset:Number.NEGATIVE_INFINITY}
					).element;

					if(draggedItem){
						if(afterElement==null)list.appendChild(draggedItem);
						else list.insertBefore(draggedItem,afterElement);
					}
				});
			});
		}

