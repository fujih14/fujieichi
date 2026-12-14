import type { AstroInstance } from 'astro';
import { Instagram, Mail } from 'lucide-astro';

export interface SocialLink {
	name: string;
	url: string;
	icon: AstroInstance;
}

export default {
	title: 'FUJI EICHI',
	favicon: 'favicon.ico',
	owner: '藤慧一',
	ownerEn: 'Fuji Eichi',
	role: '書籍挿画・イラストレーション',
	socialLinks: [
		{
			name: 'Instagram',
			url: 'https://www.instagram.com/fujieichi/',
			icon: Instagram,
		} as SocialLink,
		{
			name: 'Email',
			url: 'mailto:fujieichi@gmail.com',
			icon: Mail,
		} as SocialLink,
	],
};
