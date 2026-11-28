import { initializeApp } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-app.js";
import { 
  getFirestore, doc, setDoc, getDoc, getDocs, collection, deleteDoc,
  getCountFromServer, query, where 
} from "https://www.gstatic.com/firebasejs/10.8.0/firebase-firestore.js";
import { 
  getAuth, signInWithEmailAndPassword, createUserWithEmailAndPassword, signOut, onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/10.8.0/firebase-auth.js";

const firebaseConfig = {
  apiKey: "AIzaSyDf5Jn5s4bgs50uwCP0XkU-kHS-nTbjnhM",
  authDomain: "ertsolutions-40d76.firebaseapp.com",
  projectId: "ertsolutions-40d76",
  storageBucket: "ertsolutions-40d76.firebasestorage.app",
  messagingSenderId: "559504462996",
  appId: "1:559504462996:web:05fb96aa56f1dd727f9081",
  measurementId: "G-PRSYHJYPZX"
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app); 
export const auth = getAuth(app); 

export async function loginUser(email, password) { return await signInWithEmailAndPassword(auth, email, password); }
export async function registerUser(email, password) { return await createUserWithEmailAndPassword(auth, email, password); }
export async function logoutUser() { await signOut(auth); }
export async function saveTeacherProfile(uid, profileData) { await setDoc(doc(db, "Teachers", uid), profileData, { merge: true }); }
export async function getTeacherProfile(uid) {
  const snap = await getDoc(doc(db, "Teachers", uid));
  return snap.exists() ? Object.assign({uid: snap.id}, snap.data()) : null;
}
export async function getAllTeachers() {
  const snap = await getDocs(collection(db, "Teachers"));
  let teachers = [];
  snap.forEach(d => teachers.push(Object.assign({uid: d.id}, d.data())));
  return teachers;
}

export async function getAdminStats() {
  const pendingSnap = await getCountFromServer(collection(db, "Pending_Content"));
  const liveSnap = await getCountFromServer(collection(db, "Live_Content"));
  return { pending: pendingSnap.data().count, live: liveSnap.data().count };
}

export async function getTeacherStats(authorId, authorName) {
  if (!authorId) return { pending: 0, live: 0 };
  const pSnap = await getDocs(query(collection(db, "Pending_Content"), where("authorId", "==", authorId)));
  const lSnap = await getDocs(query(collection(db, "Live_Content"), where("authorId", "==", authorId)));
  let pendingIds = new Set(); pSnap.forEach(d => pendingIds.add(d.id));
  let liveIds = new Set(); lSnap.forEach(d => liveIds.add(d.id));

  if (authorName) {
    const legP = await getDocs(query(collection(db, "Pending_Content"), where("author", "==", authorName)));
    legP.forEach(d => { if(!d.data().authorId) pendingIds.add(d.id); });
    const legL = await getDocs(query(collection(db, "Live_Content"), where("author", "==", authorName)));
    legL.forEach(d => { if(!d.data().authorId) liveIds.add(d.id); });
  }
  return { pending: pendingIds.size, live: liveIds.size };
}

export async function getTeacherSubmissions(authorId, authorName) {
  if (!authorId) return { pending: [], live: [] };
  const pMap = new Map();
  const lMap = new Map();

  const pSnap = await getDocs(query(collection(db, "Pending_Content"), where("authorId", "==", authorId)));
  pSnap.forEach(d => pMap.set(d.id, d.data()));

  const lSnap = await getDocs(query(collection(db, "Live_Content"), where("authorId", "==", authorId)));
  lSnap.forEach(d => lMap.set(d.id, d.data()));

  if (authorName) {
    const legP = await getDocs(query(collection(db, "Pending_Content"), where("author", "==", authorName)));
    legP.forEach(d => { if (!d.data().authorId) pMap.set(d.id, d.data()); });
    const legL = await getDocs(query(collection(db, "Live_Content"), where("author", "==", authorName)));
    legL.forEach(d => { if (!d.data().authorId) lMap.set(d.id, d.data()); });
  }

  const sortByTimeDesc = (a, b) => (b.timestamp || 0) - (a.timestamp || 0);
  return {
    pending: Array.from(pMap.values()).sort(sortByTimeDesc),
    live: Array.from(lMap.values()).sort(sortByTimeDesc)
  };
}

export async function submitContent(classId, subject, chapter, type, typeName, title, authorName, authorId, contentPayload) {
  const baseId = `class${classId}_${subject}_ch${chapter}_${type}`;
  const uniqueId = baseId + '_' + Date.now(); 
  await setDoc(doc(db, "Pending_Content", uniqueId), {
    id: uniqueId, class: String(classId), subject: subject, chapter: String(chapter), type: type, typeName: typeName,
    title: title, author: authorName, authorId: authorId, content: contentPayload, timestamp: new Date().getTime() 
  });
}

export async function getPendingContent() {
  const querySnapshot = await getDocs(collection(db, "Pending_Content"));
  let pendingItems = [];
  querySnapshot.forEach((docSnap) => pendingItems.push(docSnap.data()));
  pendingItems.sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));
  return pendingItems;
}

export async function approveContent(pendingItem) {
  const liveItem = { ...pendingItem };
  await setDoc(doc(db, "Live_Content", pendingItem.id), liveItem); 
  await deleteDoc(doc(db, "Pending_Content", pendingItem.id)); 
}
export async function rejectContent(docId) { await deleteDoc(doc(db, "Pending_Content", docId)); }

export async function updatePendingContent(docId, newTitle, newContentPayload) {
  await setDoc(doc(db, "Pending_Content", docId), { title: newTitle, content: newContentPayload }, { merge: true });
}

export async function getLiveContentAll() {
  const querySnapshot = await getDocs(collection(db, "Live_Content"));
  let liveItems = [];
  querySnapshot.forEach((docSnap) => liveItems.push(docSnap.data()));
  liveItems.sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));
  return liveItems;
}

export async function getChapterContentCounts(classId, subject, chapter) {
  const q = query(collection(db, "Live_Content"),
    where("class", "==", String(classId)),
    where("subject", "==", subject),
    where("chapter", "==", String(chapter))
  );
  const snap = await getDocs(q);
  const counts = {
    notes: 0,
    lesson_menu: 0,
    innovative: 0,
    tlm: 0,
    qa: 0,
    quiz: 0
  };
  snap.forEach(d => {
    const data = d.data();
    const t = data.type || '';
    if (t === 'quiz') {
      const qLen = Array.isArray(data.content) ? data.content.length : 1;
      counts.quiz += qLen;
    } else if (t.startsWith('lesson_')) {
      counts.lesson_menu += 1;
      counts[t] = (counts[t] || 0) + 1;
    } else if (t.startsWith('qa_')) {
      counts.qa += 1;
      counts[t] = (counts[t] || 0) + 1;
    } else if (counts[t] !== undefined) {
      counts[t] += 1;
    }
  });
  return counts;
}

export async function fetchLiveContent(classId, subject, chapter, type) {
  const q = query(collection(db, "Live_Content"),
    where("class", "==", String(classId)),
    where("subject", "==", subject),
    where("chapter", "==", String(chapter)),
    where("type", "==", type)
  );
  
  const querySnapshot = await getDocs(q);
  if (querySnapshot.empty) return null;

  let docs = [];
  querySnapshot.forEach(docSnap => docs.push(docSnap.data()));
  docs.sort((a, b) => (a.timestamp || 0) - (b.timestamp || 0));

  let mergedContent = null;
  let authors = new Set();
  let typeName = "";

  docs.forEach((data) => {
    if(data.author) authors.add(data.author);
    if(!typeName && data.typeName) typeName = data.typeName;

    if (type === 'quiz') {
      if (!mergedContent) mergedContent = [];
      if (Array.isArray(data.content)) {
        mergedContent = mergedContent.concat(data.content);
      }
    } else if (type.startsWith('qa_')) {
      if (!mergedContent) mergedContent = [];
      mergedContent.push({
        title: data.title || "Question",
        content: data.content || "",
        author: data.author || "Teacher"
      });
    } else {
      if (!mergedContent) mergedContent = "";
      if (mergedContent !== "") mergedContent += `<hr class="my-10 border-slate-200 border-2 rounded-full">`;
      
      // Prevent duplicate H1 title when legacy TLM items embedded <h1>title</h1> inside content
      let cleanedBody = data.content || "";
      if (data.title) {
        const escapedTitle = data.title.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        cleanedBody = cleanedBody.replace(new RegExp(`^\\s*<h1>\\s*${escapedTitle}\\s*<\\/h1>`, 'i'), '');
      }

      mergedContent += `
        <div class="relative pt-2 pb-4">
          <div class="inline-flex items-center gap-2 bg-slate-50 text-slate-600 px-3 py-1.5 rounded-lg text-xs font-bold border border-slate-200 mb-4 shadow-sm">
            👨‍🏫 Contributed by: <span class="text-sky">${data.author || 'Teacher'}</span>
          </div>
          <h2 class="font-baloo text-2xl font-bold text-dark mb-4 border-b border-slate-100 pb-3">${data.title || typeName}</h2>
          <div class="text-slate-700 text-[1.1rem] leading-relaxed reading-entry">${cleanedBody}</div>
        </div>`;
    }
  });

  return {
    title: typeName, 
    typeName: typeName,
    author: Array.from(authors).join(', '),
    content: mergedContent
  };
}

export async function deleteLiveContent(docId) { await deleteDoc(doc(db, "Live_Content", docId)); }
export async function updateLiveContent(docId, newTitle, newContentPayload) { 
  await setDoc(doc(db, "Live_Content", docId), { title: newTitle, content: newContentPayload }, { merge: true }); 
}
