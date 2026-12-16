import { collection, doc, getDocs, onSnapshot, orderBy, query, setDoc, deleteDoc, serverTimestamp, GeoPoint } from 'firebase/firestore';
import { db } from './firebase';

export type Pharmacy = { id: string; name: string; locality: string; location: GeoPoint };

// Récupérer la liste publique des pharmacies une seule fois au chargement
export async function getPharmacies(): Promise<Pharmacy[]> {
  const snap = await getDocs(query(collection(db, 'pharmacies'), orderBy('name')));
  return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Pharmacy, 'id'>) }));
}

// Écouter en temps réel les favoris de l'utilisateur connecté
export function watchFavourites(uid: string, onChange: (ids: Set<string>) => void) {
  return onSnapshot(
    collection(db, 'users', uid, 'favourites'),
    (snap) => onChange(new Set(snap.docs.map((d) => d.id))),
    (err) => console.warn('favourites:', err.code)
  );
}

// Ajouter un favori (utilise l'ID de la pharmacie pour éviter les doublons)
export function addFavourite(uid: string, p: Pharmacy) {
  return setDoc(doc(db, 'users', uid, 'favourites', p.id), {
    name: p.name,
    addedAt: serverTimestamp(),
  });
}

// Retirer un favori
export function removeFavourite(uid: string, pharmacyId: string) {
  return deleteDoc(doc(db, 'users', uid, 'favourites', pharmacyId));
}