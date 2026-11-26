
import { createAttribute } from "../language/helper/createAttribute";
import { Java } from "../language/java";
import { htmlLanguage } from "@codemirror/lang-html";
//import {Tree, MountedTree, InnerParse, TreeNode, checkRanges, Range, materialize, enterFragments} from "@lezer/common";

export class SourceFile{
  constructor(name,fileType,project){
    this.name=name;
    this.fileType=fileType;
    this.useGlobalCSS=true;
    this.project=project;
    this.attributeErrors=null;
    this.attributes={};
    this.errors=[];
    this.isHidden=false;
    this.isEditorShown=true;
    this.uml=false;
    this.superClazz=Java.clazzes.HtmlPage;
    /**der erste Kindknoten des ClassBody: */
    this.src="";
    if(this.fileType==="html"){
      this.src=`<!DOCTYPE HTML>
<html>
  <head>
    
  </head>
  <body>
    
  </body>
</html>`
    }
  }
  getSaveObject(){
    let o={};
    o.name=this.name;
    o.src=this.src;
    o.isHidden=this.isHidden;
    o.fileType=this.fileType;
    o.useGlobalCSS=this.useGlobalCSS;
    o.isEditorShown=this.isEditorShown;
    return o;
  }

  getAttribute(name,staticAccess){
    
    let a=this.attributes[name];
    if(!a && this.superClazz){
      a=this.superClazz.getAttribute(name,staticAccess);
      if(a && a.error){
        a=null;
      }
    }
    if(!a){
      return {
        error: "Die Klasse '"+this.name+"' hat kein "+(staticAccess? "statisches ":"")+"Attribut namens '"+name+"'."
      };
    }
    if(staticAccess){
      if(a.isStatic && a.isStatic() || a.static){
        return a;
      }else{
        return {
          error: "Das Attribut '"+name+"' ist nicht statisch.",
          clazzHasAttribute: true
        };
      }
    }else{
      if(a.isStatic && a.isStatic() || a.static){
        return {
          error: "Das Attribut '"+name+"' ist statisch. Verwende '"+this.name+"."+name+"' um darauf zuzugreifen.",
          clazzHasAttribute: true
        };
      }else{
        return a;
      }
    }
  }

  restoreFromSaveObject(obj){
    if(obj.name){
      this.name=obj.name;
    }else{
      this.name=null;
    }
    if(obj.src){
      this.src=obj.src;
    }else{
      this.src="";
    }
    this.isEditorShown=true;
    if(obj.isEditorShown===false) this.isEditorShown=false;
    if(obj.useGlobalCSS){
      this.useGlobalCSS=obj.useGlobalCSS;
    }else{
      this.useGlobalCSS=true;
    }
    this.fileType=obj.fileType;
    this.isHidden=false;
    if(obj.isHidden){
      this.isHidden=true;
    }
  }
  compile(){
    
  }
  getConstructorParameters(){
    return null;
  }
  compileDeclaration(){}
  compileDeclarationTypeParameters(){}
  compileMemberDeclarations(){}
  compileMethods(){}
  resolveSuperClazz(){}
  generateSrcAndTree(src){
    this.src=src;
  }
  getMethodByPosition(){}
  getRealSuperClazz(){
    return this.superClazz;
  }
  getRuntimeInfos(){ }
  hasStaticMainMethod(){
    return false;
  }
  getAllAttributeNames(){
    return [];
  }
  getFileName(){
    return this.name+"."+this.getFileExtension();
  }
  getFileExtension(){
    return this.fileType;
  }
  isUIClazz(){return false;}
  isNative(){return false;}
  getStringifiedSourceCode(includeEruda){
    let src=this.src;
    this.attributes={};
    if(this.useGlobalCSS && this.project.css.trim().length>0){
      let css=this.project.prepareCSS(this.project.css);
      let pos=src.indexOf("<head");
      if(pos>=0){
        pos=src.indexOf(">",pos+1);
        if(pos>=0){

          src=src.substring(0,pos+1)+"\n<style>\n"+css+"\n</style>\n"+src.substring(pos+1);
        }
      }
    }
    let tree=htmlLanguage.parser.parse(src);
    let changes=[];
    tree.cursor().iterate((cursor)=>{
      let content;
      if(cursor.name==="AttributeName"){
        content=src.substring(cursor.from,cursor.to).toLowerCase();
        if(content==="href" || content==="src"){
          let node=cursor.node;
          let attribute=node.parent;
          let value=attribute.lastChild;
          let sValue=src.substring(value.from,value.to);
          let tagname=attribute.parent.firstChild.nextSibling;
          let sTagname=src.substring(tagname.from,tagname.to);
          let len=sValue.length;
          if(sValue.substring(1,5)!=="http"){
            if(sTagname==="a"){
              if(sValue.substring(len-6,len-1)===".html"){
                let change={
                  from: value.from,
                  to: value.to,
                  ov: sValue,
                  nv: "javascript:$showPage("+JSON.stringify(sValue.substring(1,len-6))+")"
                }
                changes.push(change);
              }
            }else if(sTagname==="img"){
              let assetName=sValue.substring(1,sValue.length-1);
              let asset=this.project.getAssetByName(assetName);
              if(asset){
                // let change={
                //   from: value.from,
                //   to: value.to,
                //   ov: sValue,
                //   nv: asset.file.code
                // };
                let change={
                  from: attribute.from-1,
                  to: attribute.from,
                  ov: "",
                  nv: ' data-asset="'+assetName+'" '
                };
                changes.push(change);
              }
            }
          }
        }else if(content==="id"){
          let node=cursor.node;
          let attribute=node.parent;
          let value=attribute.lastChild;
          let id=src.substring(value.from+1,value.to-1);
          this.attributes[id]=createAttribute({
            name: id,
            type: "HtmlElement"
          },this,true,"public");
        }
      }
      return true;
    });
    if(changes.length>0){
      changes.sort((a,b)=>{
        return a.from-b.from;
      });
      let parts=[];
      let c=changes[0];
      //parts.push(src.substring(0,c.from));
      let last=0;
      for(let i=0;i<changes.length;i++){
        let c=changes[i];
        parts.push(src.substring(last,c.from));
        parts.push(c.nv);
        last=c.to;
      }
      parts.push(src.substring(last));
      src=parts.join("");
    }
    let mainClazz=this.project.getMainClazz();
    let javaAPI="";
    if(mainClazz){
      for(let mn in mainClazz.methods){
        javaAPI+=mn+": async function(){return await $java('"+mn+"',arguments)},"
      }
    }
    let erudaCode="";
    if(includeEruda){
      erudaCode=`(()=>{
      window.addEventListener('DOMContentLoaded',()=>{let script = document.createElement('script'); 
      script.src="https://cdn.jsdelivr.net/npm/eruda"; 
      document.body.append(script);
      script.onload = function () { 
        eruda.init(); 
      };
    })})();`;
    }

    src=`<script>window.onerror=function(error, source, line, col, event){$reportError({error,line,col, file: ${JSON.stringify(this.name)}})}; function $reportError(data){window.parent.postMessage({type: 'reportError', data })}</script>`+src;
    src+=`\n<script>
      ${erudaCode}
      $main={
        ${javaAPI}
      };
      async function $java(funcName, arguments){
        let data={
          methodName: funcName,
          args: []
        };
        for(let i=0;i<arguments.length;i++){
          data.args.push(arguments[i]);
        }
        let p=new Promise((ful,rej)=>{
          window.$fullfillPromise=function(res){
            console.log("fulfill",res);
            ful(res);
          }
          window.parent.postMessage({
            type: "callMethod",
            data
          });
        });
        let q=await p;
        return q;
      }
      function $getAssetFromParent(assetName){
        if(window.parent!==window){
          let p=new Promise((fulfill,reject)=>{
            let listener=(ev)=>{
              if(ev.data.type==="get-asset-answer" && ev.data.assetName===assetName){
                window.removeEventListener("message",listener);
                fulfill(ev.data.url);
              }
            };
            window.addEventListener("message",listener);
            window.parent.postMessage({type: "get-asset", data: {assetName}});
          });
          return p;
        }
      }
      function $showPage(s){
        window.parent.postMessage({
          type: "showPage",
          data: s
        });
      }
      function $replaceObjectURLs(){
        if(!window.$servedFiles) window.$servedFiles={};
        let els=document.querySelectorAll("[href]");
        for(let i=0;i<els.length;i++){
          let e=els[i];
          let href=e.getAttribute('href');
          let file=window.$servedFiles[href];
          if(file){
            e.href=file.url;
          }
        }
        els=document.querySelectorAll("[src]");
        for(let i=0;i<els.length;i++){
          let e=els[i];
          let src=e.getAttribute('src');
          let file=window.$servedFiles[src];
          if(file){
            const s = document.createElement('script');
            s.src = file.url;
            document.body.appendChild(s);
            e.remove();
          }else{
            /*Versuch: Asset ersetzen:*/
            let p=$getAssetFromParent(src);
            p.then((url)=>{
              e.src=url;
            });
          }
        }
      }
      window.$servedFiles=(`;
    src=JSON.stringify(src);
    src+="+JSON.stringify(window.$servedFiles)+\");$replaceObjectURLs();</script>\";";
    src=src.replace(/</g,"\\x3C");
    return src;
  }
  getJavaScriptCode(includeEruda){
    if(this.fileType==="html"){
      return this.getHtmlJavaScriptCode(includeEruda);
    }else{
      return this.getServeFileJavaScriptCode();
    }
  }
  getUIPreviewCode(includeEruda){
    let code=this.project.getUIPreviewCode(this,includeEruda);
    return code;
  }
  getServeFileJavaScriptCode(){
    let src=this.src;
    let code=`\n$serveFile(${JSON.stringify(this.name+"."+this.fileType)},${JSON.stringify(src)},${JSON.stringify(this.fileType)})\n`;
    return code;
  }

  getHtmlJavaScriptCode(includeEruda){
    let code="class "+this.name+" extends HtmlPage";
    code+="{";
    code+="\nstatic $self;\n";//=$new("+this.name+");";
    let attributesCode="";
    // for(let i in this.attributes){
    //   let a=this.attributes[i];
    //   attributesCode+="\n"+a.getDeclarationJavaScriptCode()+";";
    // }
    // code+=attributesCode;
    code+=`static async $createSelf(){
      ${this.name}.$self=$new(${this.name});
      if(window.webMode){
        ${this.name}.$self.$el.style.display="none";
      }
      ${this.name}.$self.$el.id="${this.name}.html";
      let code=${this.getStringifiedSourceCode(includeEruda)};
      ${this.name}.$self.$el.srcdoc=code;
      let p=new Promise((fulfill,reject)=>{
        ${this.name}.$self.$el.onload=async (ev)=>{
          fulfill();
        }
        ${this.name}.$self.$el.onerror=(ev)=>{
          reject();
        } 
      }); 
      await p;
    }`;
    code+="\nasync $constructor(){";
    code+="await super.$constructor();";
    code+="\nreturn this;"
    code+="\n}";

    code+="\n}";
    return code;
  }

  getMethod(name,staticAccess){
    
    let m;
    m=this.superClazz.getMethod(name,staticAccess);
    if(m && m.error){
      m=null;
    }
    if(!m){
      return {
        error: "Die Klasse '"+this.name+"' hat keine "+(staticAccess? "statische ":"")+"Methode namens '"+name+"'."
      };
    }
    if(staticAccess){
      if(m.isStatic && m.isStatic() || m.static){
        return m;
      }else{
        return {
          error: "Die Methode '"+name+"' ist nicht statisch."
        };
      }
    }else{
      if(m.isStatic && m.isStatic() || m.static){
        return {
          error: "Die Methode '"+name+"' ist statisch. Verwende '"+this.name+"."+name+"(...)' um darauf zuzugreifen."
        };
      }else{
        return m;
      }
    }
  }

  toString(){
    return this.name;
  }

  
}