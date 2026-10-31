import * as DocumentPicker from 'expo-document-picker';

/** expo-file-system has no web support: the browser downloads the file instead. */
export async function shareBackup(text: string, fileName: string): Promise<void> {
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

export async function pickBackupText(): Promise<string | null> {
  const result = await DocumentPicker.getDocumentAsync({ type: '*/*' });
  if (result.canceled) return null;
  return result.assets[0].file!.text();
}
