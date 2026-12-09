import{Br as ss,R as Gr,Rn as ce,W as I$1,Xr as ve,di as z1,hn as YD,jr as qr,tn as W}from"./chunk-DceFFcnq.js";function k(e){return Array.isArray(e)?e:[e]}var i=new WeakMap;var v=(()=>{class e{_appRef;_injector=I$1(ce);_environmentInjector=I$1(ve);load(t){let n=this._appRef=this._appRef||this._injector.get(ss),o=i.get(n);o||(o={loaders:new Set,refs:[]},i.set(n,o),n.onDestroy(()=>{i.get(n)?.refs.forEach(h=>h.destroy()),i.delete(n)})),o.loaders.has(t)||(o.loaders.add(t),o.refs.push(z1(t,{environmentInjector:this._environmentInjector})))}static ɵfac=function(n){return new(n||e)};static ɵprov=qr({token:e,factory:e.ɵfac})}return e})();var E=(()=>{class e{static ɵfac=function(n){return new(n||e)};static ɵcmp=YD({type:e,selectors:[[`ng-component`]],exportAs:[`cdkVisuallyHidden`],decls:0,vars:0,template:function(n,o){},styles:[`.cdk-visually-hidden {
  border: 0;
  clip: rect(0 0 0 0);
  height: 1px;
  margin: -1px;
  overflow: hidden;
  padding: 0;
  position: absolute;
  width: 1px;
  white-space: nowrap;
  outline: 0;
  -webkit-appearance: none;
  -moz-appearance: none;
  left: 0;
}
[dir=rtl] .cdk-visually-hidden {
  left: auto;
  right: 0;
}
`],encapsulation:2})}return e})();var a;function x(){if(a===void 0&&(a=null,typeof window<`u`)){let e=window;if(e.trustedTypes!==void 0)try{a=e.trustedTypes.createPolicy(`angular#components`,{createHTML:r=>r})}catch(r){console.error(r)}}return a}function M(e){return x()?.createHTML(e)||e}function S(e,r,t){e.innerHTML=M(t.sanitize(W.HTML,r)||``)}function I(e,r=0){return H(e)?Number(e):arguments.length===2?r:0}function H(e){return!isNaN(parseFloat(e))&&!isNaN(Number(e))}function P(e){return e instanceof Gr?e.nativeElement:e}export{S as a,P as i,I as n,k as o,M as r,v as s,E as t};