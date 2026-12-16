import React, { useEffect, useState } from 'react';
import { View, Text, FlatList, StyleSheet, TouchableOpacity, Button } from 'react-native';
import { useRouter } from 'expo-router';
import { useAuth } from '../context/auth';
import { auth } from '../lib/firebase';
import { signOut } from 'firebase/auth';
import { getPharmacies, watchFavourites, addFavourite, removeFavourite, Pharmacy } from '../lib/pharmacies';

export default function PharmaciesScreen() {
  const { user } = useAuth();
  const router = useRouter();

  if (!user) return null;

  const [pharmacies, setPharmacies] = useState<Pharmacy[]>([]);
  const [favourites, setFavourites] = useState<Set<string>>(new Set());

  useEffect(() => {
    getPharmacies().then(setPharmacies).catch((e) => console.warn(e.code));
  }, []);

  useEffect(() => {
    return watchFavourites(user.uid, setFavourites);
  }, [user]);

  const handleSignOut = () => {
    signOut(auth);
  };

  const renderItem = ({ item }: { item: Pharmacy }) => {
    const isFav = favourites.has(item.id);

    return (
      <View style={styles.card}>
        <View style={styles.textContainer}>
          <Text style={styles.title}>{item.name}</Text>
          <Text style={styles.subtitle}>{item.locality}</Text>
        </View>
        
        <Button
          title="Livrer"
          onPress={() =>
            router.push({
              pathname: '/checkout',
              params: { pharmacyId: item.id, pharmacyName: item.name },
            })
          }
        />

        <TouchableOpacity
          style={styles.starButton}
          onPress={() => (isFav ? removeFavourite(user.uid, item.id) : addFavourite(user.uid, item))}
        >
          <Text style={styles.star}>{isFav ? '⭐' : '☆'}</Text>
        </TouchableOpacity>
      </View>
    );
  };

  const ListHeader = () => (
    <View style={styles.userBanner}>
      <Text style={styles.userEmail}>{user.email}</Text>
      <Button title="Déconnexion" onPress={handleSignOut} color="#D9534F" />
    </View>
  );

  return (
    <View style={styles.container}>
      <FlatList
        data={pharmacies}
        keyExtractor={(item) => item.id}
        renderItem={renderItem}
        ListHeaderComponent={ListHeader}
        contentContainerStyle={styles.list}
        contentInsetAdjustmentBehavior="automatic"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F5F5F5' },
  list: { padding: 15 },
  userBanner: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#E8E8E8',
    padding: 15,
    borderRadius: 12,
    marginBottom: 15,
    marginTop: 15,
  },
  userEmail: { fontSize: 14, color: '#333', flex: 1 },
  card: {
    flexDirection: 'row',
    backgroundColor: '#FFF',
    padding: 15,
    marginBottom: 10,
    borderRadius: 12,
    elevation: 2,
    shadowColor: '#000',
    shadowOpacity: 0.1,
    shadowRadius: 4,
    alignItems: 'center',
  },
  textContainer: { flex: 1 },
  title: { fontSize: 18, fontWeight: 'bold', color: '#000' },
  subtitle: { fontSize: 14, color: '#666', marginTop: 4 },
  starButton: { padding: 10, marginLeft: 5 },
  star: { fontSize: 26 },
});