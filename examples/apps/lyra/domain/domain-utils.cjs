'use strict';
const fail=(code,message)=>{const error=new Error(message);error.code=code;throw error;};
function references(ctx,data){
 const person=ctx.binding.people.some(p=>p.person_id===data.owner_person_id);
 const account=ctx.binding.accounts.some(a=>a.app_id===ctx.app_id&&a.account_id===data.account_id&&a.owner_person_id===data.owner_person_id);
 if(!person||!account)fail('invalid_seed','Account and owner must exist in the supplied binding.');
}
const FEE=189, TAX=0.095;
function quote(priceCents, seats){
 const tickets=priceCents*seats, fee=FEE*seats, tax=Math.round((tickets+fee)*TAX);
 return {ticket_cents:tickets, fee_cents:fee, tax_cents:tax, amount_cents:tickets+fee+tax};
}
module.exports={fail,references,quote,FEE,TAX};
