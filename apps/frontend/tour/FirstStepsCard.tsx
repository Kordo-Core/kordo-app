import { Pressable, View } from 'react-native';
import { CommonActions, useNavigation } from '@react-navigation/native';
import { useTheme } from '@emotion/react';
import Animated, { FadeInDown, LinearTransition } from 'react-native-reanimated';
import { Icon, Text, useToast } from 'kordo-ui';
import { CURRENT_PROFILE, GYMS } from 'fake_data';
import { doneCount, doneList, firstSteps, FOLLOWS_GOAL, useFirstSteps } from './firstSteps';
import { Anchor } from './Anchor';

const INK = '#0B1410';
const NEON = '#3DFFA8';

// Carte « Tes premiers pas » en haut de l'accueil : 5 actions qui se cochent toutes seules
export function FirstStepsCard() {
  const theme = useTheme();
  const navigation = useNavigation();
  const { addToast } = useToast();
  const s = useFirstSteps();
  if (!s.visible) return null;

  const done = doneList(s);
  const n = doneCount(s);
  const gym = GYMS.find((g) => g.id === CURRENT_PROFILE.mainGymId);
  const toast = (message: string) =>
    addToast({ message, type: 'success', showLoader: false, isClosable: true, duration: 2500 });
  const toTab = (screen: 'Search' | 'Add') =>
    navigation.dispatch(CommonActions.navigate({ name: 'MainTabs', params: { screen } }));

  const items = [
    {
      label: 'Choisir ta salle',
      sub: gym?.name ?? 'Ta salle principale',
      cta: 'Fait',
      go: () => toast(`Ta salle : ${gym?.name ?? ''} · modifiable dans ton profil`),
    },
    {
      label: 'Activer Meet',
      sub: s.meet ? 'Grimpeurs croisés en séance' : 'Retrouve les grimpeurs croisés',
      cta: 'Activer',
      go: () => {
        firstSteps.activateMeet();
        toast(`Meet activé · Premiers pas ${doneCount({ ...s, meet: true })} / 5`);
      },
    },
    {
      label: `Suivre ${FOLLOWS_GOAL} grimpeurs`,
      sub: `${Math.min(FOLLOWS_GOAL, s.follows)} sur ${FOLLOWS_GOAL}`,
      cta: 'Suivre',
      go: () => toTab('Search'),
    },
    {
      label: 'Valider ton premier bloc',
      sub: 'Salles › les blocs de ta salle',
      cta: 'Y aller',
      go: () =>
        gym &&
        navigation.dispatch(
          CommonActions.navigate({ name: 'Gym', params: { gymId: gym.id, initialTab: 'blocs' } }),
        ),
    },
    {
      label: 'Publier ta première séance',
      sub: 'Avec le bouton orange',
      cta: 'Y aller',
      go: () => toTab('Add'),
    },
  ];

  return (
    <Animated.View entering={FadeInDown.duration(500)} layout={LinearTransition}>
      <Anchor
        id="home.firststeps"
        style={{
          marginHorizontal: theme.spacing.lg,
          borderRadius: 12,
          backgroundColor: INK,
          overflow: 'hidden',
          boxShadow: '0px 16px 32px rgba(11, 20, 16, 0.18)',
        }}
      >
        <View style={{ paddingTop: 16, paddingHorizontal: 16, paddingBottom: 14, gap: 9 }}>
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              height: 20,
            }}
          >
            <Text size={12} extraBold style={{ color: NEON, letterSpacing: 1.2 }}>
              TES PREMIERS PAS · {n} / 5
            </Text>
            <Pressable
              onPress={() => {
                firstSteps.setVisible(false);
                toast('Premiers pas masqués · à retrouver dans Paramètres › Aide & guides');
              }}
              accessibilityLabel="Masquer les premiers pas"
              style={{
                width: 32,
                height: 32,
                marginRight: -6,
                borderRadius: 6,
                backgroundColor: 'rgba(255, 255, 255, 0.1)',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Icon name="DismissRegular" size={14} color="#FFFFFF" />
            </Pressable>
          </View>
          <Text variant="display" size={35} appearance="white">
            {n === 5 ? 'Saison lancée !' : 'Lance ta saison'}
          </Text>
          <View
            style={{
              height: 8,
              borderRadius: 4,
              backgroundColor: 'rgba(255, 255, 255, 0.12)',
              overflow: 'hidden',
            }}
          >
            <View
              style={{
                width: `${(n / 5) * 100}%`,
                height: '100%',
                borderRadius: 4,
                backgroundColor: NEON,
              }}
            />
          </View>
        </View>

        <View style={{ backgroundColor: theme.colors.surface }}>
          {items.map((it, i) => (
            <Pressable
              key={it.label}
              onPress={it.go}
              accessibilityRole="button"
              accessibilityState={{ checked: done[i] }}
              style={({ pressed }) => ({
                height: 56,
                paddingLeft: 14,
                paddingRight: 12,
                borderTopWidth: i ? 1 : 0,
                borderTopColor: theme.colors.border,
                flexDirection: 'row',
                alignItems: 'center',
                gap: 12,
                opacity: pressed ? 0.7 : 1,
              })}
            >
              <View
                style={{
                  width: 26,
                  height: 26,
                  borderRadius: 5,
                  backgroundColor: done[i] ? theme.colors.secondary.base : 'transparent',
                  borderWidth: done[i] ? 0 : 2,
                  borderColor: theme.colors.border,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                {done[i] && <Icon name="CheckmarkRegular" size={14} color="#FFFFFF" />}
              </View>
              <View style={{ flex: 1, gap: 2 }}>
                <Text
                  size={15}
                  bold
                  style={{
                    textDecorationLine: done[i] ? 'line-through' : 'none',
                    color: done[i] ? theme.colors.textMuted : theme.colors.text,
                  }}
                >
                  {it.label}
                </Text>
                <Text size={12} style={{ color: theme.colors.textMuted }}>
                  {it.sub}
                </Text>
              </View>
              <View
                style={{
                  height: 28,
                  paddingHorizontal: 10,
                  borderRadius: 4,
                  backgroundColor: done[i] ? theme.colors.soft : INK,
                  justifyContent: 'center',
                }}
              >
                <Text size={12} extraBold style={{ color: done[i] ? theme.colors.softText : NEON }}>
                  {done[i] ? 'Fait' : it.cta}
                </Text>
              </View>
            </Pressable>
          ))}
          <View
            style={{
              minHeight: 48,
              flexDirection: 'row',
              alignItems: 'center',
              gap: 10,
              paddingVertical: 8,
              paddingHorizontal: 14,
              backgroundColor: '#FFE6D3',
            }}
          >
            <View
              style={{
                width: 30,
                height: 30,
                borderRadius: 5,
                backgroundColor: theme.colors.primary.base,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Icon name="TrophyRegular" size={16} color={INK} />
            </View>
            <Text size={12} bold style={{ flex: 1, lineHeight: 16, color: INK }}>
              {n === 5
                ? 'Trophée « Premier de cordée » débloqué. Bravo !'
                : 'Termine les 5 pour débloquer le trophée « Premier de cordée ».'}
            </Text>
          </View>
        </View>
      </Anchor>
    </Animated.View>
  );
}
