import { EventEmitter } from 'events';

export const workflowEvents = new EventEmitter();

workflowEvents.setMaxListeners(100);
