import EventEmitter from './EventEmitter';

export default class BootScreen extends EventEmitter {
    container: HTMLElement | null;
    textElement: HTMLElement | null;
    cursorElement: HTMLElement | null;
    messages: string[];
    isLoaded: boolean;
    currentMessageIndex: number;
    typingDelay: number;

    constructor() {
        super();
        this.container = document.getElementById('boot-screen');
        this.textElement = document.getElementById('boot-text');
        this.cursorElement = document.querySelector('.boot-cursor');
        
        this.isLoaded = false;
        this.currentMessageIndex = 0;
        this.typingDelay = 150; // Delay between simulated boot messages

        this.messages = [
            'System Bootstrap v2.3.1',
            'Copyright (c) 1995-2026',
            'Checking Memory... 640K OK',
            'Initializing graphics subsystem...',
            '[ OK ] Video memory mounted.',
            'Mounting volume adamos-lovat.vercel.app...',
            '[ OK ] iframe container ready.',
            'Starting WebGL Renderer...',
            'Loading 3D assets (this may take a moment)...'
        ];

        if (this.container && this.textElement) {
            // Bypass sequence and remove immediately
            this.container.remove();
            this.isLoaded = true;
            this.trigger('complete');
        }
    }

    startSequence() {
        this.typeNextMessage();
    }

    typeNextMessage() {
        if (!this.textElement) return;

        if (this.currentMessageIndex < this.messages.length) {
            const msg = this.messages[this.currentMessageIndex];
            const p = document.createElement('div');
            p.textContent = msg;
            this.textElement.appendChild(p);

            this.currentMessageIndex++;

            // Variable delay to make it feel real
            const delay = this.typingDelay + Math.random() * 300;
            setTimeout(() => this.typeNextMessage(), delay);
        } else {
            // Finished static messages, wait for 3D load
            this.waitForLoad();
        }
    }

    waitForLoad() {
        if (this.isLoaded) {
            this.finishBoot();
        } else {
            // Keep printing dots or wait for ready signal
            const p = document.createElement('div');
            p.textContent = 'Awaiting resources...';
            this.textElement?.appendChild(p);
        }
    }

    setLoaded() {
        this.isLoaded = true;
        if (this.currentMessageIndex >= this.messages.length) {
            this.finishBoot();
        }
    }

    finishBoot() {
        if (!this.textElement || !this.container) return;

        const p = document.createElement('div');
        p.textContent = '[ OK ] ALL SYSTEMS READY. ENTERING 3D SPACE...';
        p.style.color = '#fff';
        this.textElement.appendChild(p);

        setTimeout(() => {
            if (this.container) {
                this.container.style.opacity = '0';
                // Remove from DOM after fade out
                setTimeout(() => {
                    this.container?.remove();
                    this.trigger('complete');
                }, 1500);
            }
        }, 800);
    }
}
