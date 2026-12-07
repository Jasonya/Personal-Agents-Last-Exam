'use strict';
function log(ctx,step,details={}){try{if(typeof ctx?.log==='function')ctx.log(step,details);}catch{}}
module.exports={log};
