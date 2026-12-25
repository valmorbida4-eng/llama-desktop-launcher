#define _GNU_SOURCE
#include <dlfcn.h>
#include <stdio.h>
#include <string.h>
#include <ctype.h>
/* Funções CUDA que a libcuda da VM não tem passam a responder CUDA_ERROR_NOT_SUPPORTED (801), em vez de faltar. */
static int nao_suportado(void){return 801;}
static void reg(const char*n){FILE*f=fopen("/root/shim/faltam.txt","a");if(f){fprintf(f,"%s\n",n);fclose(f);}}
static int (*g1)(const char*,void**,int,unsigned long long);static int (*g2)(const char*,void**,int,unsigned long long,void*);
static int w1(const char*n,void**p,int v,unsigned long long f){int r=g1(n,p,v,f);if(r||!*p){reg(n);*p=(void*)nao_suportado;}return 0;}
static int w2(const char*n,void**p,int v,unsigned long long f,void*s){int r=g2(n,p,v,f,s);if(r||!*p){reg(n);*p=(void*)nao_suportado;}return 0;}
typedef void*(*F)(void*,const char*);
void *dlsym(void *h,const char *n){static F r;if(!r)r=(F)dlvsym(RTLD_NEXT,"dlsym","GLIBC_2.2.5");if(!r)r=(F)dlvsym(RTLD_NEXT,"dlsym","GLIBC_2.34");
 void*p=r(h,n);if(p&&!strcmp(n,"cuGetProcAddress")){g1=p;return w1;}if(p&&!strcmp(n,"cuGetProcAddress_v2")){g2=p;return w2;}if(!p&&n&&n[0]=='c'&&n[1]=='u'&&isupper(n[2])&&!strstr(n,"Hai")){reg(n);return (void*)nao_suportado;}return p;}
