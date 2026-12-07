!function(){"use strict";let e;self.onmessage=({data:t})=>{clearInterval(e),e=setInterval((()=>self.postMessage("tick")),t.interval)}}();
