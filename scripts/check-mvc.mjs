import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const ts = createRequire(new URL('../backend/package.json', import.meta.url))('typescript');
const projectPath = (file) => relative(root, file).split(sep).join('/');

function* sources(directory) {
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const file = join(directory, entry.name);
    if (entry.isDirectory()) yield* sources(file);
    else if (/\.tsx?$/.test(entry.name)) yield file;
  }
}

function dependencyError(source, target) {
  const [app, , layer] = source.split('/');
  const local = target.startsWith(app + '/src/');
  const targetLayer = local ? target.split('/')[2] : '';
  if (app === 'backend') {
    if (layer === 'validators' && (local ? targetLayer !== 'validators' : !target.startsWith('shared/') && target !== 'zod'))
      return 'Los esquemas compartidos sólo dependen de Zod, del catálogo y de otros validadores.';
    if (
      layer === 'routes' &&
      local &&
      !['routes', 'middleware', 'controllers'].includes(targetLayer)
    )
      return 'Las rutas delegan en controladores y middleware.';
    if (
      ['models', 'services'].includes(layer) &&
      (target === 'express' ||
        ['controllers', 'middleware', 'routes', 'views'].includes(targetLayer))
    )
      return 'El dominio debe poder ejecutarse fuera de Express.';
    if (
      ['routes', 'controllers', 'services', 'views'].includes(layer) &&
      (/^mysql2(?:\/|$)/.test(target) || /^backend\/src\/config\/database(?:\.|$)/.test(target))
    )
      return 'El acceso a MySQL corresponde al modelo.';
    if (layer === 'views' && ['models', 'services', 'controllers'].includes(targetLayer))
      return 'Las vistas HTTP reciben el resultado del controlador.';
    if (layer === 'models' && targetLayer === 'services')
      return 'Un modelo no debe invocar un caso de uso de la aplicación.';
  } else {
    const view = ['views', 'screens', 'components'].includes(layer);
    if (
      view &&
      (['infrastructure', 'services', 'storage'].includes(targetLayer) ||
        [
          'axios',
          'expo-sqlite',
          'expo-secure-store',
          '@react-native-async-storage/async-storage',
        ].includes(target))
    )
      return 'La vista obtiene datos mediante su controlador o modelo.';
    if (
      layer === 'models' &&
      ['controllers', 'views', 'screens', 'components', 'navigation'].includes(targetLayer)
    )
      return 'El modelo es independiente de la interfaz y sus controladores.';
    if (layer === 'controllers' && ['views', 'screens', 'components'].includes(targetLayer))
      return 'El controlador devuelve estado y acciones a la vista.';
    if (
      /^(?:frontend|mobile|backend)\/src\//.test(target) &&
      !local &&
      !target.startsWith('backend/src/validators/')
    )
      return 'Los clientes comparten contratos, no implementaciones privadas de otra aplicación.';
  }
}

let errors = 0;
for (const app of ['backend', 'frontend', 'mobile']) {
  for (const file of sources(join(root, app, 'src'))) {
    const source = projectPath(file);
    const ast = ts.createSourceFile(file, readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true);
    const clientView = /^(frontend\/src\/views|mobile\/src\/(screens|components))\//.test(source);
    function report(node, message) {
      const { line } = ast.getLineAndCharacterOfPosition(node.getStart(ast));
      console.error(source + ':' + (line + 1) + ' ' + message);
      errors++;
    }
    function visit(node) {
      const specifier =
        ts.isImportDeclaration(node) || ts.isExportDeclaration(node)
          ? node.moduleSpecifier
          : ts.isCallExpression(node) && node.expression.kind === ts.SyntaxKind.ImportKeyword
            ? node.arguments[0]
            : undefined;
      if (specifier && ts.isStringLiteralLike(specifier)) {
        const name = specifier.text;
        const target = name.startsWith('.') ? projectPath(resolve(dirname(file), name)) : name;
        const error = dependencyError(source, target);
        if (error) report(node, error + ' (' + name + ')');
      }
      if (clientView && ts.isCallExpression(node)) {
        const call = node.expression.getText(ast);
        if (/^(?:(?:window|globalThis)\.)?(?:fetch$|(?:localStorage|sessionStorage)\.)/.test(call))
          report(node, 'Mueve la petición o el almacenamiento fuera de la vista.');
      }
      ts.forEachChild(node, visit);
    }
    visit(ast);
  }
}
if (errors) process.exitCode = 1;
else console.log('MVC verificado en la API, la web y la aplicación móvil.');
