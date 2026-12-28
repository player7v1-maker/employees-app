import * as SecureStore from 'expo-secure-store';
import { desk } from './desk';

export const AFTER_FIRST_UNLOCK = SecureStore.AFTER_FIRST_UNLOCK;
export const getItemAsync = (key: string) => (desk ? desk.get(key) : SecureStore.getItemAsync(key));
export const setItemAsync = (key: string, value: string, how?: SecureStore.SecureStoreOptions) => (desk ? desk.set(key, value) : SecureStore.setItemAsync(key, value, how));
export const deleteItemAsync = (key: string) => (desk ? desk.set(key, null) : SecureStore.deleteItemAsync(key));
