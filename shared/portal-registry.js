(function(root){
 const entries=[
 {id:'online',navTitle:'Online Agroforestry',title:'Online Agroforestry Training',href:'/academy/online/',color:'#24563D',course:'online_tree_planting',description:'Online lessons, optional onboarding and tutor questions.'},
 {id:'distance',navTitle:'Distance Certificate',title:'Distance Certificate Course Agroforestry',href:'/academy/distance/',color:'#805329',course:'arboriculture_1',description:'Course modules and assignments.'},
 {id:'donors',navTitle:'Donors and investors',title:'Communicate effectively with donors and investors',href:'/academy/donors/',color:'#B65C16',course:'donor_investor_funding',description:'Reports, proposals and business development.'},
 {id:'profile',navTitle:'My profile and support',title:'My profile and support requests',href:'/student-account/',color:'#326B73',description:'Your private writing, questions and staff feedback.'},
 {id:'staff',navTitle:'Staff',title:'KETSO staff login',href:'/staff-home/',color:'#414B43',description:'Staff uploads and administration.'}
 ];
 const registry={entries,extraCourse:'https://forms.zohopublic.eu/greenmakombeh/form/KETSOAcademyEnrolinanothercourse/formperma/FWXOc5zBBvDexB4K15XxcJypcvSrt6CYM5mOSMe2Ipg',logo:'/assets/brand/ketso_logo_transparent_clean.png'};
 if(typeof module==='object')module.exports=registry;else root.KetsoPortal=registry;
})(typeof window==='object'?window:globalThis);
