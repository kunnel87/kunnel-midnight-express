/* Online lobby foundation. No game state is transmitted yet. */
let onlineApp, onlineAuth, onlineDb, onlineRoom, onlineUnsubscribe;
async function onlineLobby(){
 document.getElementById('nav').hidden=true;
 A.innerHTML='<section><h2>Online-Lobby</h2><p>Erstelle einen privaten Raum oder tritt mit einem Einladungscode bei.</p><label>Einladungscode <input id="roomCode" maxlength="6" autocomplete="off" style="width:100%;padding:12px"></label><button id="createRoom">Raum erstellen</button><button id="joinRoom">Raum beitreten</button><p id="onlineStatus">Verbindung wird vorbereitet …</p><div id="onlineMembers"></div><button id="leaveRoom">Verlassen</button></section>';
 const status=document.getElementById('onlineStatus');
 document.getElementById('leaveRoom').onclick=async()=>{if(onlineUnsubscribe)onlineUnsubscribe();if(onlineRoom&&onlineAuth?.currentUser)await onlineDb.ref('rooms/'+onlineRoom+'/members/'+onlineAuth.currentUser.uid).remove().catch(()=>{});onlineRoom=null;menu()};
 try{
 if(!window.MIDNIGHT_FIREBASE?.apiKey)throw Error('Firebase muss zuerst eingerichtet werden (firebase-config.js).');
 if(!window.firebase){for(const lib of ['app','auth','database'])await new Promise((resolve,reject)=>{let s=document.createElement('script');s.src='https://www.gstatic.com/firebasejs/10.14.1/firebase-'+lib+'-compat.js';s.onload=resolve;s.onerror=()=>reject(Error('Firebase nicht erreichbar'));document.head.append(s)})}
 onlineApp=firebase.apps.length?firebase.app():firebase.initializeApp(window.MIDNIGHT_FIREBASE);onlineAuth=onlineApp.auth();onlineDb=onlineApp.database();if(!onlineAuth.currentUser)await onlineAuth.signInAnonymously();status.textContent='Verbunden. Raum erstellen oder beitreten.';
 const uid=onlineAuth.currentUser.uid;
 async function enter(code,create){try{if(!/^[A-Z0-9]{6}$/.test(code))throw Error('Bitte sechs Zeichen eingeben.');if(onlineRoom)throw Error('Bitte zuerst den Raum verlassen.');const ref=onlineDb.ref('rooms/'+code);if(create){await ref.set({host:uid,members:{[uid]:true}})}else{await ref.child('members/'+uid).set(true)}onlineRoom=code;const member=ref.child('members/'+uid);await member.onDisconnect().remove();const cb=s=>{let v=s.val();if(!v){status.textContent='Raum geschlossen.';return}status.textContent='Einladungscode: '+code;document.getElementById('onlineMembers').textContent=Object.keys(v.members||{}).length+' Spieler verbunden (max. 5). Online-Spielzüge folgen in einem späteren Update.'};ref.on('value',cb,e=>status.textContent=e.message);onlineUnsubscribe=()=>ref.off('value',cb)}catch(e){status.textContent=e.message}}
 document.getElementById('createRoom').onclick=()=>{const a=new Uint32Array(6);crypto.getRandomValues(a);enter(Array.from(a,x=>'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[x%32]).join(''),true)};
 document.getElementById('joinRoom').onclick=()=>enter(document.getElementById('roomCode').value.trim().toUpperCase(),false);
 }catch(e){status.textContent=e.message}
}
