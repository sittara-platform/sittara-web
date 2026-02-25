const https = require('https');

const url = "https://dxekhdiomzpfcwitzhbj.supabase.co/storage/v1/object/public/images/menu/186acb4c-9afd-455e-a95b-bfb2c14548e1/1a71f32b-4270-4a8e-aa31-69c57de474c2.png";

https.get(url, (res) => {
    console.log("STATUS:", res.statusCode);
    console.log("HEADERS:", res.headers);
    res.resume();
}).on('error', (e) => {
    console.error("GET error:", e);
});
