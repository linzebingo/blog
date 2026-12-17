---
title: "如何为jQuery插件编写声明"
date: "2018-10-20T01:57:42+00:00"
description: 为 jQuery 插件的静态方法与实例方法编写 TypeScript 声明。
---

## 为jQuery的静态方法写声明文件

如增加 `$.query.keys.pageSize`、`$.query.get('pageSize')` 方法：



```typescript
/// <reference types="jquery" />

declare class QueryObject {
    keys: { [name: string]: string };
    get(key: string): string;
}

interface JQueryStatic {
    query: QueryObject;
}
```



## 为jquery的实例方法写声明文件

如增加 `$('select').selectric()` 方法：



```typescript
/// <reference types="jquery" />

interface SelectricSettings {

}
interface JQuery {
    selectric(settings: SelectricSettigns): JQuery;
}
```
