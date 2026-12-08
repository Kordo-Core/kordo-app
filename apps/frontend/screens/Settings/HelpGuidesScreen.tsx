import { Pressable, ScrollView, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useTheme } from '@emotion/react';
import { Icon, ListRow, Text, Toggle } from 'kordo-ui';
import { ScreenHeader } from '../../components/ScreenHeader/ScreenHeader';
import { ScreenLayout } from '../../components/ScreenLayout/ScreenLayout';
import { SettingsGroup } from '../../components/SettingsGroup/SettingsGroup';
import { SettingIcon } from '../../components/SettingIcon/SettingIcon';
import { RootStackParamList } from '../../App';
import { useTour } from '../../tour/TourProvider';
import { CHAPTERS } from '../../tour/tourSteps';
import { doneCount, firstSteps, useFirstSteps } from '../../tour/firstSteps';

// Aide & guides : tout ce qui a été montré à l'arrivée, à revoir quand on veut
export default function HelpGuidesScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const theme = useTheme();
  const tour = useTour();
  const steps = useFirstSteps();

  return (
    <ScreenLayout>
      <ScreenHeader gap={8} title="Aide & guides" onBack={() => navigation.goBack()} />

      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ gap: 8, paddingTop: 6, paddingBottom: 30 }}
      >
        <Text
          appearance="gray"
          style={{ marginHorizontal: theme.spacing.lg + 4, marginBottom: 6, lineHeight: 21 }}
        >
          Tout ce qui t’a été montré au début, à revoir quand tu veux.
        </Text>

        {/* La visite : carte verte avec son bouton de lancement */}
        <View
          style={{
            marginHorizontal: theme.spacing.lg,
            padding: 18,
            gap: 10,
            borderRadius: 12,
            backgroundColor: theme.colors.secondary.base,
          }}
        >
          <Text variant="eyebrow" size={11} style={{ color: theme.colors.soft }}>
            La visite · {CHAPTERS.length} étapes
          </Text>
          <Text variant="display" size={31} appearance="white">
            Revoir le tour de Kordo
          </Text>
          <Pressable
            onPress={tour.start}
            style={({ pressed }) => ({
              alignSelf: 'flex-start',
              height: 44,
              paddingHorizontal: 16,
              borderRadius: 6,
              backgroundColor: '#0B1410',
              flexDirection: 'row',
              alignItems: 'center',
              gap: 8,
              transform: [{ scale: pressed ? 0.97 : 1 }],
            })}
          >
            <Icon name="play" size={14} color="#3DFFA8" />
            <Text size={14} extraBold style={{ color: '#3DFFA8' }}>
              Lancer la visite
            </Text>
          </Pressable>
        </View>

        <SettingsGroup title="Sur les écrans">
          <ListRow
            left={<SettingIcon name="CheckmarkCircleRegular" />}
            primaryText={
              <Text appearance="black" style={{ fontFamily: theme.fonts.semiBold }}>
                Premiers pas sur l’accueil
              </Text>
            }
            secondaryText={
              <Text size="xs" appearance="gray">
                {doneCount(steps)} / 5 terminés · la carte en haut de l’accueil
              </Text>
            }
            right={
              <Toggle value={steps.visible} onChange={(v: boolean) => firstSteps.setVisible(v)} />
            }
          />
        </SettingsGroup>

        <SettingsGroup>
          <ListRow
            left={<SettingIcon name="ChatRegular" tone="neutral" />}
            primaryText={
              <Text appearance="black" style={{ fontFamily: theme.fonts.semiBold }}>
                Une question ?
              </Text>
            }
            secondaryText={
              <Text size="xs" appearance="gray">
                Écris à l’équipe Kordo, réponse en 24 h
              </Text>
            }
          />
        </SettingsGroup>
      </ScrollView>
    </ScreenLayout>
  );
}
