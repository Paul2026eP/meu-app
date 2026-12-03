import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  FlatList,
  Alert,
  StyleSheet,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAudioRecorder, useAudioPlayer, RecordingPresets, AudioModule } from 'expo-audio';
import { File, Paths } from 'expo-file-system';
import { Ionicons } from '@expo/vector-icons';
import {
  initDB,
  insertFlashcard,
  getFlashcards,
  updateFlashcard,
  deleteFlashcard,
  Flashcard,
} from '../database/db';

export default function FlashcardsApp() {
  const [cards, setCards] = useState<Flashcard[]>([]);
  const [titulo, setTitulo] = useState('');
  const [traducao, setTraducao] = useState('');
  const [recordedUri, setRecordedUri] = useState<string | null>(null);
  const [isRecording, setIsRecording] = useState(false);

  // Controle de edição e visualização do card
  const [editingId, setEditingId] = useState<number | null>(null);
  const [flippedIds, setFlippedIds] = useState<Record<number, boolean>>({});

  // Controle de reprodução de áudio
  const [activeAudioUri, setActiveAudioUri] = useState<string | null>(null);

  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const player = useAudioPlayer(activeAudioUri);

  useEffect(() => {
    initDB();
    loadCards();
  }, []);

  const loadCards = () => {
    setCards(getFlashcards());
  };

  // Gerenciamento de Permissões + Gravação
  const handleToggleRecord = async () => {
    try {
      if (isRecording) {
        await recorder.stop();
        setIsRecording(false);

        if (recorder.uri) {
          // Move o áudio usando a nova API File e Paths
          const fileName = `pronuncia_${Date.now()}.m4a`;
          const arquivoTemporario = new File(recorder.uri);
          const destinoPermanente = new File(Paths.document, fileName);

          await arquivoTemporario.move(destinoPermanente);
          setRecordedUri(destinoPermanente.uri);
        }
      } else {
        const permission = await AudioModule.requestRecordingPermissionsAsync();
        if (!permission.granted) {
          Alert.alert(
            'Permissão Necessária',
            'Habilite o acesso ao microfone para gravar a pronúncia.'
          );
          return;
        }

        // Habilita o modo de gravação no dispositivo antes de iniciar
        await AudioModule.setAudioModeAsync({
          allowsRecording: true,
          playsInSilentMode: true,
        });

        setRecordedUri(null);
        await recorder.prepareToRecordAsync();
        recorder.record();
        setIsRecording(true);
      }
    } catch (error) {
      console.error('Erro no gravador:', error);
      Alert.alert('Erro', 'Não foi possível acessar o gravador de áudio.');
      setIsRecording(false);
    }
  };

  // Salvar novo ou atualizar flashcard no SQLite
  const handleSaveCard = () => {
    if (!titulo.trim() || !traducao.trim()) {
      Alert.alert('Campos vazios', 'Preencha a palavra/frase e a tradução.');
      return;
    }

    if (editingId !== null) {
      updateFlashcard(editingId, titulo.trim(), traducao.trim());
      setEditingId(null);
    } else {
      if (!recordedUri) {
        Alert.alert('Áudio obrigatório', 'Grave a pronúncia antes de salvar o flashcard.');
        return;
      }
      insertFlashcard(titulo.trim(), traducao.trim(), recordedUri);
    }

    setTitulo('');
    setTraducao('');
    setRecordedUri(null);
    loadCards();
  };

  // Controles de Áudio: Play, Pause e Stop
  const handlePlay = (uri: string) => {
    if (activeAudioUri !== uri) {
      setActiveAudioUri(uri);
    }
    player.play();
  };

  const handlePause = () => {
    player.pause();
  };

  const handleStop = () => {
    player.pause();
    player.seekTo(0);
  };

  // Iniciar Edição
  const handleStartEdit = (item: Flashcard) => {
    setEditingId(item.id);
    setTitulo(item.titulo);
    setTraducao(item.traducao);
  };

  // Excluir Registro e Arquivo de Áudio
  const handleDelete = (item: Flashcard) => {
    Alert.alert('Excluir Flashcard', `Deseja apagar "${item.titulo}"?`, [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Excluir',
        style: 'destructive',
        onPress: async () => {
          if (activeAudioUri === item.caminho_do_arquivo) {
            handleStop();
            setActiveAudioUri(null);
          }
          try {
            // Exclui o arquivo usando a nova API File
            const arquivo = new File(item.caminho_do_arquivo);
            if (arquivo.exists) {
              arquivo.delete();
            }
          } catch (e) {
            console.warn('Erro ao deletar arquivo de áudio:', e);
          }
          deleteFlashcard(item.id);
          loadCards();
        },
      },
    ]);
  };

  // Virar Flashcard (Frente / Verso)
  const toggleFlip = (id: number) => {
    setFlippedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  return (
    <SafeAreaView style={styles.container}>
      <Text style={styles.header}>Flashcards de Idiomas</Text>

      {/* Formulário de Criação / Edição */}
      <View style={styles.formCard}>
        <Text style={styles.formTitle}>
          {editingId ? 'Editar Flashcard' : 'Novo Flashcard'}
        </Text>

        <TextInput
          style={styles.input}
          placeholder="Palavra ou frase (ex: Apple)"
          value={titulo}
          onChangeText={setTitulo}
        />

        <TextInput
          style={styles.input}
          placeholder="Tradução (ex: Maçã)"
          value={traducao}
          onChangeText={setTraducao}
        />

        {editingId === null && (
          <TouchableOpacity
            style={[styles.recordButton, isRecording && styles.recordingActive]}
            onPress={handleToggleRecord}
          >
            <Ionicons name={isRecording ? 'stop-circle' : 'mic'} size={22} color="#FFF" />
            <Text style={styles.buttonText}>
              {isRecording
                ? 'Parar Gravação'
                : recordedUri
                ? 'Pronúncia Gravada (Regravar)'
                : 'Gravar Pronúncia'}
            </Text>
          </TouchableOpacity>
        )}

        <View style={styles.formActions}>
          {editingId !== null && (
            <TouchableOpacity
              style={styles.cancelButton}
              onPress={() => {
                setEditingId(null);
                setTitulo('');
                setTraducao('');
              }}
            >
              <Text style={styles.cancelText}>Cancelar</Text>
            </TouchableOpacity>
          )}

          <TouchableOpacity style={styles.saveButton} onPress={handleSaveCard}>
            <Ionicons name="save-outline" size={20} color="#FFF" />
            <Text style={styles.buttonText}>
              {editingId ? 'Atualizar Card' : 'Salvar Flashcard'}
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Lista de Flashcards Salvos */}
      <FlatList
        data={cards}
        keyExtractor={(item) => item.id.toString()}
        contentContainerStyle={{ paddingBottom: 30 }}
        ListEmptyComponent={
          <Text style={styles.emptyText}>Nenhum flashcard cadastrado ainda.</Text>
        }
        renderItem={({ item }) => {
          const isFlipped = !!flippedIds[item.id];
          const isThisPlaying = activeAudioUri === item.caminho_do_arquivo && player.playing;

          return (
            <View style={styles.card}>
              {/* Área clicável para virar o Flashcard */}
              <TouchableOpacity style={styles.cardContent} onPress={() => toggleFlip(item.id)}>
                <Text style={styles.badge}>
                  {isFlipped ? 'TRADUÇÃO (Toque para voltar)' : 'IDIOMA (Toque para ver tradução)'}
                </Text>
                <Text style={styles.cardWord}>
                  {isFlipped ? item.traducao : item.titulo}
                </Text>
                <Text style={styles.cardDate}>Criado em: {item.data}</Text>
              </TouchableOpacity>

              {/* Controles de Áudio (Play, Pause, Stop) e CRUD (Editar, Excluir) */}
              <View style={styles.controlsRow}>
                <View style={styles.audioControls}>
                  <TouchableOpacity
                    style={styles.iconBtn}
                    onPress={() => handlePlay(item.caminho_do_arquivo)}
                  >
                    <Ionicons
                      name="play"
                      size={20}
                      color={isThisPlaying ? '#34C759' : '#007AFF'}
                    />
                  </TouchableOpacity>

                  <TouchableOpacity style={styles.iconBtn} onPress={handlePause}>
                    <Ionicons name="pause" size={20} color="#FF9500" />
                  </TouchableOpacity>

                  <TouchableOpacity style={styles.iconBtn} onPress={handleStop}>
                    <Ionicons name="stop" size={20} color="#FF3B30" />
                  </TouchableOpacity>
                </View>

                <View style={styles.crudControls}>
                  <TouchableOpacity
                    style={styles.iconBtn}
                    onPress={() => handleStartEdit(item)}
                  >
                    <Ionicons name="create-outline" size={20} color="#5856D6" />
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={styles.iconBtn}
                    onPress={() => handleDelete(item)}
                  >
                    <Ionicons name="trash-outline" size={20} color="#FF3B30" />
                  </TouchableOpacity>
                </View>
              </View>
            </View>
          );
        }}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F2F2F7',
    paddingHorizontal: 16,
  },
  header: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#1C1C1E',
marginVertical: 16,
textAlign: 'center',
},
formCard: {
backgroundColor: '#FFF',
borderRadius: 12,
padding: 16,
marginBottom: 16,
shadowColor: '#000',
shadowOpacity: 0.05,
shadowRadius: 6,
elevation: 2,
},
formTitle: {
fontSize: 16,
fontWeight: '600',
marginBottom: 12,
color: '#3A3A3C',
},
input: {
backgroundColor: '#F9F9FB',
borderWidth: 1,
borderColor: '#E5E5EA',
borderRadius: 8,
padding: 12,
marginBottom: 10,
fontSize: 15,
},
recordButton: {
flexDirection: 'row',
alignItems: 'center',
justifyContent: 'center',
backgroundColor: '#FF3B30',
padding: 12,
borderRadius: 8,
marginBottom: 10,
gap: 8,
},
recordingActive: {
backgroundColor: '#1C1C1E',
},
formActions: {
flexDirection: 'row',
gap: 10,
},
saveButton: {
flex: 1,
flexDirection: 'row',
alignItems: 'center',
justifyContent: 'center',
backgroundColor: '#007AFF',
padding: 12,
borderRadius: 8,
gap: 6,
},
cancelButton: {
justifyContent: 'center',
alignItems: 'center',
paddingHorizontal: 16,
borderRadius: 8,
backgroundColor: '#E5E5EA',
},
cancelText: {
color: '#3A3A3C',
fontWeight: '600',
},
buttonText: {
color: '#FFF',
fontWeight: '600',
fontSize: 15,
},
emptyText: {
textAlign: 'center',
color: '#8E8E93',
marginTop: 32,
fontSize: 15,
},
card: {
backgroundColor: '#FFF',
borderRadius: 12,
padding: 16,
marginBottom: 12,
shadowColor: '#000',
shadowOpacity: 0.04,
shadowRadius: 4,
elevation: 1,
},
cardContent: {
marginBottom: 12,
},
badge: {
fontSize: 11,
fontWeight: '700',
color: '#007AFF',
marginBottom: 4,
},
cardWord: {
fontSize: 20,
fontWeight: 'bold',
color: '#1C1C1E',
marginBottom: 4,
},
cardDate: {
fontSize: 12,
color: '#8E8E93',
},
controlsRow: {
flexDirection: 'row',
justifyContent: 'space-between',
borderTopWidth: 1,
borderTopColor: '#F2F2F7',
paddingTop: 10,
},
audioControls: {
flexDirection: 'row',
gap: 12,
},
crudControls: {
flexDirection: 'row',
gap: 12,
},
iconBtn: {
padding: 6,
backgroundColor: '#F2F2F7',
borderRadius: 8,
},
});




//cometntario para subir o github