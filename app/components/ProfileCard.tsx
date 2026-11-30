import { FontAwesome } from '@expo/vector-icons';
import React from 'react';
import { StyleSheet, Text, View, ViewStyle } from 'react-native';

export interface ProfileCardProps {
  title: string;
  description: string;
  icon?: keyof typeof FontAwesome.glyphMap | React.ReactNode;
  style?: ViewStyle;
}

export default function ProfileCard({
  title,
  description,
  icon = 'user',
  style,
}: ProfileCardProps) {
  return (
    <View style={[styles.card, style]}>
      <View style={styles.header}>
        {typeof icon === 'string' ? (
          <FontAwesome name={icon as any} size={16} color="#111827" />
        ) : (
          icon
        )}
        <Text style={styles.cardTitle}>{title}</Text>
      </View>
      <View style={styles.cardContent}>
        <Text style={styles.cardContentText}>{description}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    padding: 12,
    minHeight: 120,
    backgroundColor: '#FFFFFF',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  cardTitle: {
    textAlign: 'center',
    fontSize: 16,
    fontFamily: 'Fredoka',
    fontWeight: 'bold',
    color: '#111827',
  },
  cardContent: {
    marginTop: 8,
  },
  cardContentText: {
    fontSize: 14,
    color: '#4B5563',
    lineHeight: 20,
    textAlign: 'center',
  },
});
