import { Pressable, View } from 'react-native';
import { useTheme } from '@emotion/react';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, { FadeIn, FadeInDown } from 'react-native-reanimated';
import { Icon, Text } from 'kordo-ui';
import { CURRENT_USER } from 'fake_data';
import { CHAPTERS } from './tourSteps';
import { TouchBlocker } from './TouchBlocker';

const HIGHLIGHTS = [
  { label: 'Contacts', icon: 'ChatRegular' },
  { label: 'Stats', icon: 'DataHistogramRegular' },
  { label: 'Trouver', icon: 'SearchRegular' },
  { label: 'Salles', icon: 'LocationRegular' },
];

// Carte « Le tour de Kordo » : proposée à l'arrivée sur l'accueil, avant la visite
export function TourIntro({ onStart, onLater }: { onStart: () => void; onLater: () => void }) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const name = (CURRENT_USER.firstName ?? CURRENT_USER.username).toUpperCase();

  return (
    <Animated.View
      entering={FadeIn.duration(350)}
      style={{
        position: 'absolute',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        backgroundColor: 'rgba(11, 20, 16, 0.82)',
        justifyContent: 'flex-end',
        paddingHorizontal: 14,
        paddingBottom: insets.bottom + 24,
      }}
    >
      {/* Rien d'autre que la carte ne réagit tant que l'intro est affichée */}
      <TouchBlocker style={{ top: 0, left: 0, right: 0, bottom: 0 }} />
      <Animated.View
        entering={FadeInDown.duration(450).delay(80)}
        style={{
          borderRadius: 12,
          backgroundColor: theme.colors.background,
          paddingTop: 22,
          paddingHorizontal: 18,
          paddingBottom: 12,
          gap: 14,
        }}
      >
        <View
          style={{
            alignSelf: 'flex-start',
            height: 26,
            paddingHorizontal: 10,
            borderRadius: 4,
            backgroundColor: theme.colors.soft,
            justifyContent: 'center',
          }}
        >
          <Text size={12} extraBold style={{ color: theme.colors.softText, letterSpacing: 1.2 }}>
            BIENVENUE {name}
          </Text>
        </View>
        <View>
          <Text variant="display" size={47}>
            Le tour de Kordo
          </Text>
          <Text variant="display" size={47} appearance="secondary">
            en {CHAPTERS.length} étapes
          </Text>
        </View>
        <Text size={15} style={{ lineHeight: 22, color: theme.colors.textMuted }}>
          L’essentiel en {CHAPTERS.length} étapes, et c’est toi qui navigues : premiers pas,
          contacts, profil et stats, publier, trouver, salles, blocs.
        </Text>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          {HIGHLIGHTS.map((h) => (
            <View
              key={h.label}
              style={{
                flex: 1,
                height: 68,
                borderRadius: 8,
                backgroundColor: theme.colors.surface,
                borderWidth: 1,
                borderColor: theme.colors.border,
                alignItems: 'center',
                justifyContent: 'center',
                gap: 6,
              }}
            >
              <Icon name={h.icon} size={20} color={theme.colors.secondary.base} />
              <Text size={12} extraBold>
                {h.label}
              </Text>
            </View>
          ))}
        </View>
        <Pressable
          onPress={onStart}
          style={({ pressed }) => ({
            height: 58,
            borderRadius: 6,
            backgroundColor: theme.colors.secondary.base,
            alignItems: 'center',
            justifyContent: 'center',
            transform: [{ scale: pressed ? 0.98 : 1 }],
            boxShadow: '0px 10px 24px rgba(0, 132, 90, 0.18)',
          })}
        >
          <Text size={16} extraBold appearance="white">
            Faire la visite
          </Text>
        </Pressable>
        <Pressable
          onPress={onLater}
          style={{ height: 40, marginTop: -6, alignItems: 'center', justifyContent: 'center' }}
        >
          <Text size={14} bold style={{ color: theme.colors.textMuted }}>
            Plus tard
          </Text>
        </Pressable>
      </Animated.View>
    </Animated.View>
  );
}
