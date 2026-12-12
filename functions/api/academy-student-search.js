// Anonymous name search exposed contact details and was not identity verification.
// Personal-token lookup and verified portal sign-in remain the supported student paths.
export async function onRequestGet() {
  return Response.json({ok:false,error:'Sign in to the Academy portal or open your personal course link. Student name search is restricted to authorized staff.'}, {status:410,headers:{'Cache-Control':'no-store'}});
}
