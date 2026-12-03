import * as SQLite from 'expo-sqlite';

export interface Flashcard {
  id: number;
  titulo: string;             // Palavra ou frase no idioma estudado
  traducao: string;           // Significado / Verso do card
  caminho_do_arquivo: string; // Caminho local do áudio gravado
  data: string;               // Data de criação
}

const db = SQLite.openDatabaseSync('flashcards.db');

export const initDB = () => {
  db.execSync(`
    CREATE TABLE IF NOT EXISTS flashcards (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      titulo TEXT NOT NULL,
      traducao TEXT NOT NULL,
      caminho_do_arquivo TEXT NOT NULL,
      data TEXT NOT NULL
    );
  `);
};

// CREATE
export const insertFlashcard = (titulo: string, traducao: string, caminho: string) => {
  const dataAtual = new Date().toLocaleDateString('pt-BR');
  db.runSync(
    'INSERT INTO flashcards (titulo, traducao, caminho_do_arquivo, data) VALUES (?, ?, ?, ?)',
    [titulo, traducao, caminho, dataAtual]
  );
};

// READ
export const getFlashcards = (): Flashcard[] => {
  return db.getAllSync<Flashcard>('SELECT * FROM flashcards ORDER BY id DESC');
};

// UPDATE
export const updateFlashcard = (id: number, novoTitulo: string, novaTraducao: string) => {
  db.runSync(
    'UPDATE flashcards SET titulo = ?, traducao = ? WHERE id = ?',
    [novoTitulo, novaTraducao, id]
  );
};

// DELETE
export const deleteFlashcard = (id: number) => {
  db.runSync('DELETE FROM flashcards WHERE id = ?', [id]);
};
