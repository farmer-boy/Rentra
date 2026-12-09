'use strict';
var __runInitializers =
  (this && this.__runInitializers) ||
  function (thisArg, initializers, value) {
    var useValue = arguments.length > 2;
    for (var i = 0; i < initializers.length; i++) {
      value = useValue
        ? initializers[i].call(thisArg, value)
        : initializers[i].call(thisArg);
    }
    return useValue ? value : void 0;
  };
var __esDecorate =
  (this && this.__esDecorate) ||
  function (
    ctor,
    descriptorIn,
    decorators,
    contextIn,
    initializers,
    extraInitializers,
  ) {
    function accept(f) {
      if (f !== void 0 && typeof f !== 'function')
        throw new TypeError('Function expected');
      return f;
    }
    var kind = contextIn.kind,
      key = kind === 'getter' ? 'get' : kind === 'setter' ? 'set' : 'value';
    var target =
      !descriptorIn && ctor
        ? contextIn['static']
          ? ctor
          : ctor.prototype
        : null;
    var descriptor =
      descriptorIn ||
      (target ? Object.getOwnPropertyDescriptor(target, contextIn.name) : {});
    var _,
      done = false;
    for (var i = decorators.length - 1; i >= 0; i--) {
      var context = {};
      for (var p in contextIn) context[p] = p === 'access' ? {} : contextIn[p];
      for (var p in contextIn.access) context.access[p] = contextIn.access[p];
      context.addInitializer = function (f) {
        if (done)
          throw new TypeError(
            'Cannot add initializers after decoration has completed',
          );
        extraInitializers.push(accept(f || null));
      };
      var result = (0, decorators[i])(
        kind === 'accessor'
          ? { get: descriptor.get, set: descriptor.set }
          : descriptor[key],
        context,
      );
      if (kind === 'accessor') {
        if (result === void 0) continue;
        if (result === null || typeof result !== 'object')
          throw new TypeError('Object expected');
        if ((_ = accept(result.get))) descriptor.get = _;
        if ((_ = accept(result.set))) descriptor.set = _;
        if ((_ = accept(result.init))) initializers.unshift(_);
      } else if ((_ = accept(result))) {
        if (kind === 'field') initializers.unshift(_);
        else descriptor[key] = _;
      }
    }
    if (target) Object.defineProperty(target, contextIn.name, descriptor);
    done = true;
  };
var __setFunctionName =
  (this && this.__setFunctionName) ||
  function (f, name, prefix) {
    if (typeof name === 'symbol')
      name = name.description ? '['.concat(name.description, ']') : '';
    return Object.defineProperty(f, 'name', {
      configurable: true,
      value: prefix ? ''.concat(prefix, ' ', name) : name,
    });
  };
Object.defineProperty(exports, '__esModule', { value: true });
exports.AuthController = void 0;
const common_1 = require('@nestjs/common');
const swagger_1 = require('@nestjs/swagger');
const jwt_auth_guard_1 = require('./guards/jwt-auth.guard');
let AuthController = (() => {
  let _classDecorators = [
    (0, swagger_1.ApiTags)('Auth'),
    (0, common_1.Controller)('auth'),
  ];
  let _classDescriptor;
  let _classExtraInitializers = [];
  let _classThis;
  let _instanceExtraInitializers = [];
  let _register_decorators;
  let _login_decorators;
  let _getMe_decorators;
  var AuthController = (_classThis = class {
    constructor(authService) {
      this.authService =
        (__runInitializers(this, _instanceExtraInitializers), authService);
    }
    async register(dto) {
      return this.authService.register(dto);
    }
    async login(dto) {
      return this.authService.login(dto);
    }
    async getMe(user) {
      return this.authService.getMe(user.sub);
    }
  });
  __setFunctionName(_classThis, 'AuthController');
  (() => {
    const _metadata =
      typeof Symbol === 'function' && Symbol.metadata
        ? Object.create(null)
        : void 0;
    _register_decorators = [
      (0, common_1.Post)('register'),
      (0, swagger_1.ApiOperation)({ summary: 'Create a new account' }),
      (0, swagger_1.ApiResponse)({
        status: 201,
        description: 'Account created successfully',
      }),
      (0, swagger_1.ApiResponse)({
        status: 409,
        description: 'Email/Phone/CNIC pehle se exist karta hai',
      }),
    ];
    _login_decorators = [
      (0, common_1.Post)('login'),
      (0, common_1.HttpCode)(common_1.HttpStatus.OK),
      (0, swagger_1.ApiOperation)({ summary: 'Login karo' }),
      (0, swagger_1.ApiResponse)({
        status: 200,
        description: 'Login successful',
      }),
      (0, swagger_1.ApiResponse)({
        status: 401,
        description: 'Wrong credentials',
      }),
    ];
    _getMe_decorators = [
      (0, common_1.Get)('me'),
      (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard),
      (0, swagger_1.ApiBearerAuth)(),
      (0, swagger_1.ApiOperation)({ summary: 'Apni profile dekho' }),
      (0, swagger_1.ApiResponse)({ status: 200, description: 'User profile' }),
    ];
    __esDecorate(
      _classThis,
      null,
      _register_decorators,
      {
        kind: 'method',
        name: 'register',
        static: false,
        private: false,
        access: { has: (obj) => 'register' in obj, get: (obj) => obj.register },
        metadata: _metadata,
      },
      null,
      _instanceExtraInitializers,
    );
    __esDecorate(
      _classThis,
      null,
      _login_decorators,
      {
        kind: 'method',
        name: 'login',
        static: false,
        private: false,
        access: { has: (obj) => 'login' in obj, get: (obj) => obj.login },
        metadata: _metadata,
      },
      null,
      _instanceExtraInitializers,
    );
    __esDecorate(
      _classThis,
      null,
      _getMe_decorators,
      {
        kind: 'method',
        name: 'getMe',
        static: false,
        private: false,
        access: { has: (obj) => 'getMe' in obj, get: (obj) => obj.getMe },
        metadata: _metadata,
      },
      null,
      _instanceExtraInitializers,
    );
    __esDecorate(
      null,
      (_classDescriptor = { value: _classThis }),
      _classDecorators,
      { kind: 'class', name: _classThis.name, metadata: _metadata },
      null,
      _classExtraInitializers,
    );
    AuthController = _classThis = _classDescriptor.value;
    if (_metadata)
      Object.defineProperty(_classThis, Symbol.metadata, {
        enumerable: true,
        configurable: true,
        writable: true,
        value: _metadata,
      });
    __runInitializers(_classThis, _classExtraInitializers);
  })();
  return (AuthController = _classThis);
})();
exports.AuthController = AuthController;
