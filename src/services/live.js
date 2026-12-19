import {store} from '../platform/store.js';
import {atlassian} from '../platform/atlassian.js';
import {makeService} from './continuity.js';
export const service=makeService(store,atlassian);
