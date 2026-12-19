import {service} from './services/live.js';
// The event handler stores only invalidation metadata; it never executes a user's workflow.
export const onChange=async event=>service.markChange(event);
