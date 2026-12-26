import { Linking } from 'react-native';
import { waLink } from '../../domain/academyManage';

export const openWhatsApp = (phone: string, text: string) => void Linking.openURL(waLink(phone, text)).catch(() => undefined);
