/**
 * @format
 */

import { AppRegistry } from 'react-native';
import App from './App';
import appConfig from './config/app.json';

AppRegistry.registerComponent(appConfig.name, () => App);
