if (process.env.TRANSLATION_FACADE_PUBLISH_ENABLED !== 'true') {
  process.stderr.write('Protected Translation facade release is not enabled\n');
  process.exitCode = 1;
}
