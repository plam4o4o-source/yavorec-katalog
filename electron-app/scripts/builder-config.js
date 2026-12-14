'use strict';
/* Конфигурацията, която release-electron.yml подава на electron-builder
   (--config scripts/builder-config.js). Без настройките за подпис е package.json
   („build“) без никаква промяна — виж scripts/signing-config.js. */
module.exports = require('./signing-config').buildConfig(process.env);
