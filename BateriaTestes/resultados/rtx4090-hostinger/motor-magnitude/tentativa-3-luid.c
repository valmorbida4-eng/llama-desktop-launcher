#define _GNU_SOURCE
#include <dlfcn.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
/* cuDeviceGetLuid (identificador do Windows, sem uso no Linux): a camada da VM devolve 500; aqui responde o código em LUID_RC. */
static void reg(const char*n){FILE*f=fopen("/root/shim/usos.txt","a");if(f){fprintf(f,"%s\n",n);fclose(f);}}
int cuDeviceGetLuid(char*l,unsigned*m,int d){char*e=getenv("LUID_RC");int r=e?atoi(e):801;reg("cuDeviceGetLuid chamada");if(!r){if(l)memset(l,0,8);if(m)*m=1;}return r;}
typedef void*(*F)(void*,const char*);
void *dlsym(void *h,const char *n){static F r;if(!r)r=(F)dlvsym(RTLD_NEXT,"dlsym","GLIBC_2.34");if(!r)r=(F)dlvsym(RTLD_NEXT,"dlsym","GLIBC_2.2.5");
 if(n&&!strcmp(n,"cuDeviceGetLuid")){reg("dlsym");return (void*)cuDeviceGetLuid;}return r(h,n);}
