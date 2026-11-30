import { useRouter } from 'expo-router';
import React from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';

export interface PetData {
  id: string;
  name: string;
  age: string;
  image: string;
  statusColor: string;
}

interface CardPetProps {
  pet: PetData;
  isDesktop?: boolean;
}

export default function CardPet({ pet, isDesktop }: CardPetProps) {
  const router = useRouter();

  const handlePress = () => {
    router.push({
      pathname: '/detail',
      params: { id: pet.id, nome: pet.name, img: pet.image, idade: pet.age, statusColor: pet.statusColor },
    })
  }
  return (
    <Pressable 
    style={({hovered}) => [styles.card, isDesktop && styles.cardDesktop, hovered && { cursor: 'pointer', backgroundColor: '#f7f7f7' }]}
    onPress={handlePress} 
    >
      <Image 
        source={{ uri: pet.image }} 
        style={styles.petImage} 
        resizeMode="cover" 
      />
      
      <View style={styles.footer}>
        <View style={styles.info}>
          <Text style={[styles.name, isDesktop && styles.nameDesktop]}>{pet.name}</Text>
          <Text style={styles.age}>{pet.age} {parseInt(pet.age) ==  1 ? "mês" : "meses"}</Text>
        </View>
        <View style={[styles.statusBadge, { backgroundColor: pet.statusColor }]} />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    padding: 12,
    flex: 1,
    marginBottom: 16,
    
    // Sombras
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  cardDesktop: {
    maxWidth: '32%', // Limita a largura do card no PC para não esticar infinitamente
  },
  petImage: {
    width: '100%',
    aspectRatio: 1, // Mantém a proporção perfeita da imagem no PC e Celular
    borderRadius: 12,
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 12,
  },
  info: {
    flex: 1,
  },
  name: {
    fontSize: 16,
    fontFamily: 'Fredoka',
    fontWeight: 'bold',
    color: '#111827',
  },
  nameDesktop: {
    fontSize: 32,
  },
  age: {
    fontSize: 12,
    color: '#6B7280',
    marginTop: 2,
  },
  statusBadge: {
    width: 14,
    height: 14,
    borderRadius: 7,
  },
});