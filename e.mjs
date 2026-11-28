const K=process.env.GOOGLE_PLACES_API_KEY;
for (const lang of ["en","hi",""]) {
const r = await fetch("https://places.googleapis.com/v1/places:searchText",{method:"POST",headers:{"X-Goog-Api-Key":K,"Content-Type":"application/json","X-Goog-FieldMask":"places.id,places.reviews"},body:JSON.stringify({textQuery:"The Dental Lounge Dr. Nidhi Vyas Indore",...(lang?{languageCode:lang}:{})})});
console.log(lang, (await r.text()).slice(0,400));}
