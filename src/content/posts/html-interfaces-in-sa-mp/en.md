---
title: "Beyond TextDraws: HTML interfaces in SA:MP"
date: 2020-11-29T12:00:00Z
summary: A tutorial on drawing a SA:MP server's interfaces with Chromium instead of TextDraws, through CEF, from the plugin in the game to the natives in the gamemode.
note: Written in November 2020, for SA:MP 0.3.7 R1 and R3-1, with CEF 86.
tags: [Pawn, "SA:MP", C++, CEF]
---

My first tutorials were for SA:MP: [a /cuff command](../cuff-and-uncuff/), [an admin system](../admin-system-for-beginners/) and [everything about strings](../string-manipulation/). My days have since moved to the front end, where an interface is HTML, CSS and a little JavaScript, and whenever I go back to a gamemode, the part that hurts is always the same one: TextDraws.

TextDraws are what SA:MP gives a server to draw on the screen, and most of the inventories, speedometers and login screens you've seen on a server are made of them. They are boxes of text and sprites, placed by hand on a 640×448 canvas, with four fonts, no layout, no scrolling and nothing to type into, and each change is a packet from the server. A list that scrolls is a dozen TextDraws and some arithmetic. A text field is a dialog over everything else.

Multi Theft Auto has had a browser in the game since its 1.5 release in 2015, and the multiplayer mods for GTA V all have one. SA:MP never got one, but nothing stops a plugin from bringing it in. The Chromium Embedded Framework (CEF) puts Chromium inside any Windows program, and it can draw a page into a buffer instead of a window. Last year, ZOTTCE published [samp-cef](https://github.com/ZOTTCE/samp-cef), which does exactly that for SA:MP, in Rust. I read through it, and this tutorial builds the same idea from scratch, in C++, one piece at a time, with the places where I chose differently and the other ways I found of doing it.

What it costs, before anything else:

- **Players install it:** an ASI loader, a small plugin, and about 160 MB of Chromium.
- **It leans on samp.dll's insides** for one thing, the cursor, so it supports the 0.3.7 R1 and R3-1 clients only.
- **Not everyone will have it,** so your dialogs and TextDraws stay, for the players without it.

## How it fits together

There are five pieces, three on the player's side and two on the server's:

| Piece | Runs in | Does |
|---|---|---|
| `ui.asi` | the game, gta_sa.exe | Starts Chromium, draws the page over the game, hands it the player's input, keeps a line open to the server |
| `ui_helper.exe` | its own processes, started by Chromium | Runs the page's JavaScript, and gives the page a `samp` object to talk through |
| The page | Chromium | The interface itself: HTML, CSS and JavaScript, served from your website |
| `ui.dll` or `ui.so` | the SA:MP server | Takes the players' connections, gives Pawn its natives and callbacks |
| `ui.inc` | the gamemode | Declares them, and wires the plugin into the gamemode's callbacks |

The server and the players' plugins talk in lines of text over TCP, one message per line:

| Line | From | Means |
|---|---|---|
| `hello 1 <name>` | the player | This is the plugin, version 1, of the player with this name |
| `open <url>` | the server | Open this page, in place of any other |
| `close` | the server | Close the page |
| `focus 1` or `focus 0` | the server | Give the page the player's mouse and keyboard, or give them back |
| `loaded <status>` | the player | The page loaded, with this HTTP status, or 0 if it didn't |
| `emit <event> <data>` | either | An event for the other side, with its data as text |

The page talks to the plugin in the game with `samp.emit(event, data)` and `samp.focus(focused)`, and hears from the gamemode through an event on its window.

## What you need

To build it:

- **Visual Studio 2019,** with its C++ tools, and **CMake.** Everything here is 32-bit, because the game is, and so is the SA:MP server, on Windows and on Linux.
- **CEF 86,** the 32-bit Windows build, from [Spotify's automated builds](https://cef-builds.spotifycdn.com/index.html). The minimal distribution is enough: the headers, the libraries, and the files Chromium needs beside them.
- **The [DirectX SDK (June 2010)](https://www.microsoft.com/en-us/download/details.aspx?id=6812),** for D3DX, which the Windows SDK no longer has.
- **[MinHook](https://github.com/TsudaKageyu/minhook),** to hook functions in the game.
- **The SA:MP plugin SDK,** for the server's plugin: `amx.h`, `plugincommon.h` and `amxplugin.cpp`.

To play with it: GTA San Andreas 1.0 US, SA:MP 0.3.7 R1 or R3-1, an ASI loader, such as Silent's ASI Loader or the Ultimate ASI Loader, which load every `.asi` file in the game's folder, and the DirectX End-User Runtime, for the `d3dx9_43.dll` the plugin needs, if another game hasn't installed it already.

## The helper

Chromium isn't one process. Each page runs in its own, and so does some of Chromium's other work, like the network. Chromium starts them by running a program again with a `--type` argument: a browser built on CEF usually runs its own executable again, and its `main` hands those runs to CEF. Our browser lives inside gta_sa.exe, and running gta_sa.exe again would start the game, so CEF gets a small executable of its own to run instead.

That executable is also where the page's JavaScript runs, which makes it the place for the `samp` object:

```cpp
#include <windows.h>
#include "include/cef_app.h"
#include "include/cef_v8.h"

namespace {

// samp.emit(event, data) and samp.focus(focused): messages to the game's side.
class Bridge : public CefV8Handler {
public:
    bool Execute(const CefString& name, CefRefPtr<CefV8Value>, const CefV8ValueList& arguments,
                 CefRefPtr<CefV8Value>&, CefString& exception) override
    {
        CefRefPtr<CefProcessMessage> message = CefProcessMessage::Create(name);
        CefRefPtr<CefListValue> list = message->GetArgumentList();

        if (name == "emit") {
            if (arguments.empty() || !arguments[0]->IsString()) {
                exception = "samp.emit(event, data): the event's name is a string";
                return true;
            }

            CefString data = arguments.size() > 1 ? Text(arguments[1]) : CefString();

            // The server takes lines of 2048 bytes at most, and a character can take two.
            if (data.length() > 1000) {
                exception = "samp.emit(event, data): the data is longer than 1000 characters";
                return true;
            }

            list->SetString(0, arguments[0]->GetStringValue());
            list->SetString(1, data);
        } else {
            list->SetBool(0, !arguments.empty() && arguments[0]->IsBool() && arguments[0]->GetBoolValue());
        }

        CefV8Context::GetCurrentContext()->GetFrame()->SendProcessMessage(PID_BROWSER, message);

        return true;
    }

private:
    // The gamemode gets text: strings as they are, numbers written out.
    static CefString Text(CefRefPtr<CefV8Value> value)
    {
        if (value->IsString()) return value->GetStringValue();
        if (value->IsInt()) return std::to_string(value->GetIntValue());
        if (value->IsDouble()) return std::to_string(value->GetDoubleValue());

        return CefString();
    }

    IMPLEMENT_REFCOUNTING(Bridge);
};

class App : public CefApp, public CefRenderProcessHandler {
public:
    CefRefPtr<CefRenderProcessHandler> GetRenderProcessHandler() override { return this; }

    // Each time the page gets a fresh window object: samp, on the page itself only.
    void OnContextCreated(CefRefPtr<CefBrowser>, CefRefPtr<CefFrame> frame, CefRefPtr<CefV8Context> context) override
    {
        if (!frame->IsMain()) {
            return;
        }

        CefRefPtr<CefV8Handler> bridge = new Bridge;
        CefRefPtr<CefV8Value> samp = CefV8Value::CreateObject(nullptr, nullptr);

        samp->SetValue("emit", CefV8Value::CreateFunction("emit", bridge), V8_PROPERTY_ATTRIBUTE_READONLY);
        samp->SetValue("focus", CefV8Value::CreateFunction("focus", bridge), V8_PROPERTY_ATTRIBUTE_READONLY);
        context->GetGlobal()->SetValue("samp", samp, V8_PROPERTY_ATTRIBUTE_READONLY);
    }

private:
    IMPLEMENT_REFCOUNTING(App);
};

}

// Chromium runs this for each of its processes but the game's own: the page's, the network's, and others.
int APIENTRY wWinMain(HINSTANCE instance, HINSTANCE, LPWSTR, int)
{
    return CefExecuteProcess(CefMainArgs(instance), new App, nullptr);
}
```

`OnContextCreated` runs each time the page gets a fresh `window`, on each load, and gives it `samp`, read-only, in the page itself and not in any frame inside it. Each function is a `CefV8Handler`, and all `Execute` does is turn the call into a message to the game's process, which is the only one that can act on it. The data goes on as text, since that is all Pawn will see of it, and at most 1000 characters of it, which keeps each line well within what the server takes.

## Into the game

`ui.asi` is a DLL with another extension, loaded into the game by the ASI loader. Its pieces share one header, which is also a map of the rest of this tutorial:

```cpp
#pragma once

#include <string>
#include <vector>
#include <windows.h>
#include <d3d9.h>

// The link to the server: lines of text over TCP.
namespace Link {
void Start();
void Send(const std::string& line);
std::vector<std::string> Receive();
}

// The one part of samp.dll we lean on: its cursor.
namespace Samp {
bool Supported();
void Cursor(bool show);
}

// What the game draws of the page.
namespace View {
void Paint(const std::vector<RECT>& dirty, const void* buffer, int width, int height);
void Clear();
void Draw(IDirect3DDevice9* device);
void Lost();
void Restored();
}

// The page: Chromium inside the game.
namespace Page {
HWND Start(IDirect3DDevice9* device);
void Stop();
void Frame(IDirect3DDevice9* device);
void Resized();
bool Holding();
bool Input(UINT message, WPARAM wparam, LPARAM lparam);
}

// SA:MP's text is in the player's code page; Chromium's is Unicode.
inline std::wstring Wide(const std::string& text)
{
    int size = MultiByteToWideChar(CP_ACP, 0, text.data(), static_cast<int>(text.size()), nullptr, 0);
    std::wstring wide(size, L'\0');
    MultiByteToWideChar(CP_ACP, 0, text.data(), static_cast<int>(text.size()), &wide[0], size);
    return wide;
}

inline std::string Ansi(const std::wstring& text)
{
    int size = WideCharToMultiByte(CP_ACP, 0, text.data(), static_cast<int>(text.size()), nullptr, 0, nullptr, nullptr);
    std::string ansi(size, '\0');
    WideCharToMultiByte(CP_ACP, 0, text.data(), static_cast<int>(text.size()), &ansi[0], size, nullptr, nullptr);
    return ansi;
}
```

SA:MP's text, a player's name or a chat message, is in the player's code page, Windows-1252 for most and Windows-1251 in Russia, and Chromium's is Unicode. `Wide` and `Ansi` convert between the two, at the edges, so the gamemode never has to think about it.

The plugin starts in `main.cpp`:

```cpp
#include <winsock2.h>
#include <windows.h>
#include <d3d9.h>
#include "MinHook.h"
#include "ui.h"

namespace {

// Where GTA San Andreas 1.0 US keeps its Direct3D device.
IDirect3DDevice9*& gameDevice = *reinterpret_cast<IDirect3DDevice9**>(0xC97C28);

using PresentFunction = HRESULT(STDMETHODCALLTYPE*)(IDirect3DDevice9*, const RECT*, const RECT*, HWND, const RGNDATA*);
using ResetFunction = HRESULT(STDMETHODCALLTYPE*)(IDirect3DDevice9*, D3DPRESENT_PARAMETERS*);
using KeyStateFunction = SHORT(WINAPI*)(int);

PresentFunction present;
ResetFunction reset;
KeyStateFunction keyState;
WNDPROC windowProc;

LRESULT CALLBACK WindowProc(HWND window, UINT message, WPARAM wparam, LPARAM lparam)
{
    if (message == WM_DESTROY) {
        Page::Stop();
    } else if (Page::Input(message, wparam, lparam)) {
        return 0;
    }

    return CallWindowProcW(windowProc, window, message, wparam, lparam);
}

HRESULT STDMETHODCALLTYPE Present(IDirect3DDevice9* device, const RECT* source, const RECT* target, HWND window, const RGNDATA* dirty)
{
    // The first frame: Chromium, the window's messages and the link to the server.
    if (!windowProc) {
        HWND game = Page::Start(device);

        windowProc = reinterpret_cast<WNDPROC>(SetWindowLongPtrW(game, GWLP_WNDPROC, reinterpret_cast<LONG_PTR>(WindowProc)));
        Link::Start();
    }

    Page::Frame(device);

    return present(device, source, target, window, dirty);
}

HRESULT STDMETHODCALLTYPE Reset(IDirect3DDevice9* device, D3DPRESENT_PARAMETERS* parameters)
{
    View::Lost();

    HRESULT result = reset(device, parameters);

    View::Restored();
    Page::Resized();

    return result;
}

// The keys the game and SA:MP ask after, rather than wait to be told: none while the page has them.
SHORT WINAPI KeyState(int key)
{
    return Page::Holding() ? 0 : keyState(key);
}

DWORD WINAPI Setup(LPVOID)
{
    // samp.dll and the game's device both come after us.
    while (!GetModuleHandleW(L"samp.dll") || !gameDevice) {
        Sleep(100);
    }

    if (!Samp::Supported()) {
        return 0;
    }

    void** table = *reinterpret_cast<void***>(gameDevice);

    MH_Initialize();
    MH_CreateHook(table[17], reinterpret_cast<void*>(&Present), reinterpret_cast<void**>(&present));
    MH_CreateHook(table[16], reinterpret_cast<void*>(&Reset), reinterpret_cast<void**>(&reset));
    MH_CreateHookApi(L"user32", "GetAsyncKeyState", reinterpret_cast<void*>(&KeyState), reinterpret_cast<void**>(&keyState));
    MH_EnableHook(MH_ALL_HOOKS);

    return 0;
}

}

BOOL APIENTRY DllMain(HMODULE module, DWORD reason, LPVOID)
{
    if (reason == DLL_PROCESS_ATTACH) {
        DisableThreadLibraryCalls(module);
        CloseHandle(CreateThread(nullptr, 0, Setup, nullptr, 0, nullptr));
    }

    return TRUE;
}
```

`DllMain` does nothing but start a thread, because Windows holds a lock while it runs, and anything more there is asking for a deadlock. That thread waits for samp.dll and for the game's Direct3D device, which GTA San Andreas 1.0 US keeps at `0xC97C28`, and hooks the device's `Reset` and `Present`, its 17th and 18th functions, with MinHook.

`Present` shows each frame once it's drawn, on the game's own thread. That makes it the place to draw the page last, over everything, and to do anything that touches the device. The first time it runs, it starts Chromium, takes over the game window's messages, and opens the line to the server.

The hook on `GetAsyncKeyState` is for the keys the game and SA:MP check for themselves, rather than wait to be told about. While the page has the keyboard, none of them are down.

## SA:MP's cursor

When the page has the player's input, the camera has to hold still, and the mouse needs a cursor. The game reads the mouse through DirectInput, not through the window's messages, so keeping those messages from it isn't enough. SA:MP has the same problem with its own dialogs and chat, and solves it with a cursor mode on its `CGame`, which shows a cursor and locks the camera and the player's controls. We borrow it:

```cpp
#include <windows.h>
#include <vector>
#include "ui.h"

namespace {

// Where each samp.dll keeps its CGame, and its CGame's two functions for the cursor.
struct Offsets {
    DWORD game;
    DWORD setCursorMode;
    DWORD processInputEnabling;
};

Offsets offsets;
uintptr_t base;

}

namespace Samp {

// Told apart by samp.dll's own version: 0.3.7.0 for 0.3.7 R1, and 0.3.7.2 for R3-1.
bool Supported()
{
    HMODULE samp = GetModuleHandleW(L"samp.dll");
    wchar_t path[MAX_PATH];

    GetModuleFileNameW(samp, path, MAX_PATH);

    DWORD size = GetFileVersionInfoSizeW(path, nullptr);
    std::vector<BYTE> data(size);
    VS_FIXEDFILEINFO* version;
    UINT length;

    if (!size || !GetFileVersionInfoW(path, 0, size, data.data())
        || !VerQueryValueW(data.data(), L"\\", reinterpret_cast<void**>(&version), &length)
        || LOWORD(version->dwFileVersionMS) != 3 || HIWORD(version->dwFileVersionLS) != 7) {
        return false;
    }

    base = reinterpret_cast<uintptr_t>(samp);

    switch (LOWORD(version->dwFileVersionLS)) {
    case 0: // R1
        offsets = { 0x21A10C, 0x9BD30, 0x9BC10 };
        return true;
    case 2: // R3-1
        offsets = { 0x26E8F4, 0x9FFE0, 0x9FEC0 };
        return true;
    }

    return false;
}

// SA:MP's own cursor, as for its dialogs: the camera and the player held still.
void Cursor(bool show)
{
    void* game = *reinterpret_cast<void**>(base + offsets.game);

    if (!game) {
        return;
    }

    using SetCursorMode = void(__thiscall*)(void*, int, BOOL);
    using ProcessInputEnabling = void(__thiscall*)(void*);

    reinterpret_cast<SetCursorMode>(base + offsets.setCursorMode)(game, show ? 2 : 0, !show);

    if (!show) {
        reinterpret_cast<ProcessInputEnabling>(base + offsets.processInputEnabling)(game);
    }
}

}
```

The addresses differ for each samp.dll. These come from [samp-client-api](https://github.com/zottce/samp-client-api), the library samp-cef builds on, and BlastHack's SAMP-API has the same ones, for R1 and for what it calls R3-1. Mode 2 locks the camera and the controls and shows the cursor. Turning it off takes `ProcessInputEnabling` too, which hands the controls back.

This is the plugin's only dependency on samp.dll's insides. It is why only R1 and R3-1 are supported, and why `Supported` turns the plugin off for anything else, rather than call into an address that holds something else.

## Drawing the page

Chromium draws the page in its own thread, into a buffer: 4 bytes a pixel, in BGRA order, row after row from the top left. It calls `OnPaint` with that buffer and the rectangles that changed. The game's Direct3D device, though, is the game's: a Direct3D 9 device is only safe to use from two threads when it was made for it, and drawing from Chromium's thread would race the game's own. So the drawing goes in two steps:

```cpp
#include <algorithm>
#include <cstring>
#include <mutex>
#include <d3dx9.h>
#include "ui.h"

namespace {

// The page's latest frame, from Chromium's thread to the game's.
struct {
    std::mutex mutex;
    std::vector<unsigned char> pixels;
    int width = 0;
    int height = 0;
    RECT dirty = {};
} frame;

// What the game draws, made and used on the game's thread only.
IDirect3DTexture9* texture;
int textureWidth;
int textureHeight;
ID3DXSprite* sprite;

// The changed part of the frame, onto the texture.
void Upload(IDirect3DDevice9* device)
{
    std::lock_guard<std::mutex> lock(frame.mutex);

    if (IsRectEmpty(&frame.dirty)) {
        return;
    }

    if (!texture || textureWidth != frame.width || textureHeight != frame.height) {
        if (texture) {
            texture->Release();
            texture = nullptr;
        }

        if (FAILED(device->CreateTexture(frame.width, frame.height, 1, 0, D3DFMT_A8R8G8B8, D3DPOOL_MANAGED, &texture, nullptr))) {
            return;
        }

        textureWidth = frame.width;
        textureHeight = frame.height;
        frame.dirty = { 0, 0, frame.width, frame.height };
    }

    D3DLOCKED_RECT locked;

    if (SUCCEEDED(texture->LockRect(0, &locked, &frame.dirty, 0))) {
        size_t row = (frame.dirty.right - frame.dirty.left) * 4;

        for (int y = frame.dirty.top; y < frame.dirty.bottom; y++) {
            memcpy(static_cast<unsigned char*>(locked.pBits) + (y - frame.dirty.top) * locked.Pitch,
                   frame.pixels.data() + (static_cast<size_t>(y) * frame.width + frame.dirty.left) * 4,
                   row);
        }

        texture->UnlockRect(0);
    }

    frame.dirty = {};
}

}

namespace View {

// On Chromium's thread: what changed, copied aside for the game's.
void Paint(const std::vector<RECT>& dirty, const void* buffer, int width, int height)
{
    const auto* pixels = static_cast<const unsigned char*>(buffer);
    std::lock_guard<std::mutex> lock(frame.mutex);

    if (frame.width != width || frame.height != height) {
        frame.pixels.assign(pixels, pixels + static_cast<size_t>(width) * height * 4);
        frame.width = width;
        frame.height = height;
        frame.dirty = { 0, 0, width, height };
        return;
    }

    for (const RECT& rect : dirty) {
        size_t row = (rect.right - rect.left) * 4;

        for (int y = rect.top; y < rect.bottom; y++) {
            size_t offset = (static_cast<size_t>(y) * width + rect.left) * 4;

            std::copy_n(pixels + offset, row, frame.pixels.begin() + offset);
        }

        UnionRect(&frame.dirty, &frame.dirty, &rect);
    }
}

// The page gone: nothing left to draw.
void Clear()
{
    std::lock_guard<std::mutex> lock(frame.mutex);

    frame.pixels.clear();
    frame.width = frame.height = 0;
    frame.dirty = {};

    if (texture) {
        texture->Release();
        texture = nullptr;
    }
}

void Draw(IDirect3DDevice9* device)
{
    Upload(device);

    if (!texture || (!sprite && FAILED(D3DXCreateSprite(device, &sprite)))) {
        return;
    }

    device->BeginScene();
    sprite->Begin(D3DXSPRITE_ALPHABLEND);
    // Chromium's pixels come with their transparency already multiplied in.
    device->SetRenderState(D3DRS_SRCBLEND, D3DBLEND_ONE);
    // One of the page's pixels to each of the screen's, as they are.
    device->SetSamplerState(0, D3DSAMP_MINFILTER, D3DTEXF_POINT);
    device->SetSamplerState(0, D3DSAMP_MAGFILTER, D3DTEXF_POINT);
    sprite->Draw(texture, nullptr, nullptr, nullptr, D3DCOLOR_ARGB(255, 255, 255, 255));
    sprite->End();
    device->EndScene();
}

// Before and after the device is reset: a new resolution, or back from another window.
void Lost()
{
    if (sprite) {
        sprite->OnLostDevice();
    }
}

void Restored()
{
    if (sprite) {
        sprite->OnResetDevice();
    }
}

}
```

- **`Paint`,** on Chromium's thread, copies the changed rectangles aside, under a lock, and remembers where they are.
- **`Draw`,** on the game's thread, copies only that part onto the texture, then draws the texture over the whole screen with `ID3DXSprite`.

samp-cef does it differently: its `OnPaint` waits until the game has copied the frame, so the buffer can be read in place. Copying it aside costs one more copy of what changed, and in exchange, neither thread ever waits for the other.

A few lines in there are worth a closer look:

- **The texture is in `D3DPOOL_MANAGED`.** Direct3D keeps a copy of it in memory, so it survives the device being reset, when the player changes the resolution or comes back from another window. A texture in the default pool would have to be made again each time. The sprite doesn't survive it, which is what `Lost` and `Restored` are for.
- **`D3DBLEND_ONE`.** Chromium's pixels come with their transparency already multiplied into their colors. With the sprite's usual blending, the edges of anything see-through, rounded corners and shadows, come out dark.
- **Point filtering,** since every pixel of the page lands on exactly one pixel of the screen, and the usual linear filtering would blur the text.
- **`BeginScene` and `EndScene`.** By `Present`, the game has ended its scene, and Direct3D only draws inside one.

## The browser

The rest of the plugin's Chromium side is `page.cpp`, which comes in four parts, in order. The first is the browser itself, a `CefClient` that is also its own handler for the browser's drawing, life, loading and navigation:

```cpp
#include <algorithm>
#include <atomic>
#include <mutex>
#include <shlobj.h>
#include "include/cef_app.h"
#include "include/cef_client.h"
#include "include/cef_parser.h"
#include "ui.h"

namespace {

HWND window;
bool started;
// Whether the page asked for the input, and whether it has it this frame.
std::atomic<bool> focused(false);
std::atomic<bool> held(false);
// How many browsers are still alive, for CefShutdown to wait on.
std::atomic<int> alive(0);

std::string OriginOf(const CefString& url)
{
    CefURLParts parts;

    if (!CefParseURL(url, parts)) {
        return {};
    }

    return CefString(&parts.origin).ToString();
}

// One line of the protocol: no line breaks inside.
std::string Line(std::string text)
{
    std::replace(text.begin(), text.end(), '\n', ' ');
    std::replace(text.begin(), text.end(), '\r', ' ');

    return text;
}

class Client : public CefClient, public CefRenderHandler, public CefLifeSpanHandler,
               public CefLoadHandler, public CefRequestHandler {
public:
    explicit Client(std::string origin) : origin_(std::move(origin)) {}

    CefRefPtr<CefRenderHandler> GetRenderHandler() override { return this; }
    CefRefPtr<CefLifeSpanHandler> GetLifeSpanHandler() override { return this; }
    CefRefPtr<CefLoadHandler> GetLoadHandler() override { return this; }
    CefRefPtr<CefRequestHandler> GetRequestHandler() override { return this; }

    CefRefPtr<CefBrowser> Browser()
    {
        std::lock_guard<std::mutex> lock(mutex_);
        return closed_ ? nullptr : browser_;
    }

    // Closes it, or has it closed as soon as it is made.
    void Close()
    {
        std::lock_guard<std::mutex> lock(mutex_);
        closed_ = true;

        if (browser_) {
            browser_->GetHost()->CloseBrowser(true);
        }
    }

    // As large as the game's window.
    void GetViewRect(CefRefPtr<CefBrowser>, CefRect& rect) override
    {
        RECT client;

        GetClientRect(window, &client);
        rect.Set(0, 0, std::max<int>(client.right, 1), std::max<int>(client.bottom, 1));
    }

    void OnPaint(CefRefPtr<CefBrowser>, PaintElementType type, const RectList& dirty,
                 const void* buffer, int width, int height) override
    {
        if (type != PET_VIEW || closed_) {
            return;
        }

        std::vector<RECT> rects;

        for (const CefRect& rect : dirty) {
            rects.push_back({ rect.x, rect.y, rect.x + rect.width, rect.y + rect.height });
        }

        View::Paint(rects, buffer, width, height);
    }

    void OnAfterCreated(CefRefPtr<CefBrowser> browser) override
    {
        std::lock_guard<std::mutex> lock(mutex_);

        alive++;
        browser_ = browser;

        if (closed_) {
            browser->GetHost()->CloseBrowser(true);
        }
    }

    void OnBeforeClose(CefRefPtr<CefBrowser>) override
    {
        std::lock_guard<std::mutex> lock(mutex_);

        alive--;
        browser_ = nullptr;
    }

    // No popups or new windows: the page stays one page.
    bool OnBeforePopup(CefRefPtr<CefBrowser>, CefRefPtr<CefFrame>, const CefString&, const CefString&,
                       CefLifeSpanHandler::WindowOpenDisposition, bool, const CefPopupFeatures&, CefWindowInfo&,
                       CefRefPtr<CefClient>&, CefBrowserSettings&, CefRefPtr<CefDictionaryValue>&, bool*) override
    {
        return true;
    }

    // Nowhere but where the server opened it.
    bool OnBeforeBrowse(CefRefPtr<CefBrowser>, CefRefPtr<CefFrame> frame, CefRefPtr<CefRequest> request, bool, bool) override
    {
        return frame->IsMain() && OriginOf(request->GetURL()) != origin_;
    }

    void OnLoadEnd(CefRefPtr<CefBrowser>, CefRefPtr<CefFrame> frame, int status) override
    {
        if (frame->IsMain()) {
            Link::Send("loaded " + std::to_string(status));
        }
    }

    // A page that never came, or that crashed, can't give the input back.
    void OnLoadError(CefRefPtr<CefBrowser>, CefRefPtr<CefFrame> frame, ErrorCode error, const CefString&, const CefString&) override
    {
        if (frame->IsMain() && error != ERR_ABORTED) {
            focused = false;
            Link::Send("loaded 0");
        }
    }

    void OnRenderProcessTerminated(CefRefPtr<CefBrowser>, TerminationStatus) override
    {
        focused = false;
    }

    // The bridge's messages, from the page through the helper.
    bool OnProcessMessageReceived(CefRefPtr<CefBrowser>, CefRefPtr<CefFrame> frame, CefProcessId,
                                  CefRefPtr<CefProcessMessage> message) override
    {
        if (!frame->IsMain() || OriginOf(frame->GetURL()) != origin_) {
            return false;
        }

        CefRefPtr<CefListValue> arguments = message->GetArgumentList();

        if (message->GetName() == "emit") {
            std::string event = Ansi(arguments->GetString(0).ToWString());

            if (!event.empty() && event.find_first_of(" \r\n") == std::string::npos) {
                Link::Send("emit " + event + " " + Line(Ansi(arguments->GetString(1).ToWString())));
            }
        } else if (message->GetName() == "focus") {
            focused = arguments->GetBool(0);
        }

        return true;
    }

private:
    const std::string origin_;
    std::mutex mutex_;
    CefRefPtr<CefBrowser> browser_;
    std::atomic<bool> closed_{ false };

    IMPLEMENT_REFCOUNTING(Client);
};

}
```

- **`GetViewRect`** makes the page as large as the game's window, and `OnPaint` hands its frames to `View::Paint`. Chromium also draws popups, like a `<select>`'s list, apart from the page, and this skips them: build your lists in HTML.
- **`OnAfterCreated` and `OnBeforeClose`** keep hold of the browser, since creating one is asynchronous. A page closed before its browser exists gets it closed as soon as it does.
- **`OnBeforePopup` and `OnBeforeBrowse`** keep it one page, at the address the server opened it at. Following a link elsewhere, or opening a window, does nothing.
- **`OnLoadEnd` and `OnLoadError`** tell the server how the page loaded, so the gamemode can fall back to a dialog if it didn't. `ERR_ABORTED` is the navigation that `OnBeforeBrowse` just stopped, which isn't news for the server.
- **`OnProcessMessageReceived`** takes the helper's messages, from the page itself and nothing else. An event name has no spaces, and the data has no line breaks, so neither can add a line to what the server reads.

## Starting Chromium

The second part starts CEF, on the first frame:

```cpp
namespace {

class App : public CefApp {
public:
    void OnBeforeCommandLineProcessing(const CefString&, CefRefPtr<CefCommandLine> line) override
    {
        // Drawn on the processor and handed over as pixels: no GPU process beside the game.
        line->AppendSwitch("disable-gpu");
        line->AppendSwitch("disable-gpu-compositing");
    }

private:
    IMPLEMENT_REFCOUNTING(App);
};

std::wstring GameFolder()
{
    wchar_t path[MAX_PATH];

    GetModuleFileNameW(nullptr, path, MAX_PATH);

    std::wstring folder = path;

    return folder.substr(0, folder.find_last_of(L'\\'));
}

std::wstring UserFiles()
{
    wchar_t path[MAX_PATH];

    SHGetFolderPathW(nullptr, CSIDL_PERSONAL, nullptr, 0, path);

    return std::wstring(path) + L"\\GTA San Andreas User Files";
}

}

namespace Page {

HWND Start(IDirect3DDevice9* device)
{
    D3DDEVICE_CREATION_PARAMETERS creation;

    device->GetCreationParameters(&creation);
    window = creation.hFocusWindow;

    std::wstring folder = GameFolder() + L"\\ui";

    // libcef.dll is loaded from here, on the first call into it.
    SetDllDirectoryW(folder.c_str());

    CefSettings settings;

    settings.no_sandbox = true;
    settings.multi_threaded_message_loop = true;
    settings.windowless_rendering_enabled = true;
    CefString(&settings.browser_subprocess_path) = folder + L"\\ui_helper.exe";
    CefString(&settings.resources_dir_path) = folder;
    CefString(&settings.locales_dir_path) = folder + L"\\locales";
    CefString(&settings.cache_path) = UserFiles() + L"\\ui";
    CefString(&settings.log_file) = UserFiles() + L"\\ui.log";
    settings.log_severity = LOGSEVERITY_WARNING;

    started = CefInitialize(CefMainArgs(GetModuleHandleW(nullptr)), settings, new App, nullptr);

    return window;
}

}
```

- **`no_sandbox`.** Chromium's sandbox needs it to be started by an executable built for it, and gta_sa.exe isn't.
- **`multi_threaded_message_loop`** gives Chromium a thread of its own, so it never waits on the game's frames, and the game never waits on it. Without it, the game would have to call into Chromium every frame.
- **`windowless_rendering_enabled`** is what lets a browser draw into `OnPaint` instead of a window.
- **The paths are absolute,** built from the game's own folder. A plugin in the game can't count on the current folder: samp-cef's notes mention it moving as Chromium starts, taking other mods' relative paths, like CLEO's logs, with it.
- **The cache** lives in `GTA San Andreas User Files`, beside the game's own settings, so a page can keep cookies and local storage between sessions.
- **`disable-gpu`.** Chromium draws on the processor and hands over pixels, so it doesn't run a second process on the graphics card beside the game's.

`libcef.dll` is delay-loaded: Windows only looks for it on the first call into it, by which time `SetDllDirectoryW` has pointed it to the `ui` folder. That keeps all of Chromium in one folder, instead of dozens of files beside gta_sa.exe.

## What the server asks for

The third part runs what the server sends, once a frame, on the game's thread:

```cpp
namespace {

CefRefPtr<Client> client;

CefRefPtr<CefBrowser> Browser()
{
    return client ? client->Browser() : nullptr;
}

void Close()
{
    focused = false;

    if (client) {
        client->Close();
        client = nullptr;
    }

    View::Clear();
}

void Open(const std::string& url)
{
    std::string origin = OriginOf(url);

    if (origin.rfind("https://", 0) != 0 && origin.rfind("http://", 0) != 0) {
        return;
    }

    Close();

    CefWindowInfo info;
    CefBrowserSettings settings;

    info.SetAsWindowless(window);
    settings.windowless_frame_rate = 60;
    // Transparent: the game shows through wherever the page paints nothing.
    settings.background_color = 0;

    client = new Client(origin);
    CefBrowserHost::CreateBrowser(info, client, url, settings, nullptr, nullptr);
}

std::string Json(const std::string& text)
{
    CefRefPtr<CefValue> value = CefValue::Create();

    value->SetString(Wide(text));

    return CefWriteJSON(value, JSON_WRITER_DEFAULT).ToString();
}

void Emit(const std::string& event, const std::string& data)
{
    CefRefPtr<CefBrowser> browser = Browser();

    if (!browser) {
        return;
    }

    CefRefPtr<CefFrame> main = browser->GetMainFrame();

    main->ExecuteJavaScript("dispatchEvent(new CustomEvent('samp', { detail: { event: " + Json(event) + ", data: " + Json(data) + " } }))",
                            main->GetURL(), 0);
}

// One line from the server.
void Run(const std::string& line)
{
    size_t space = line.find(' ');
    std::string command = line.substr(0, space);
    std::string rest = space == std::string::npos ? "" : line.substr(space + 1);

    if (command == "open") {
        Open(rest);
    } else if (command == "close") {
        Close();
    } else if (command == "focus") {
        focused = rest == "1";
    } else if (command == "emit") {
        space = rest.find(' ');
        Emit(rest.substr(0, space), space == std::string::npos ? "" : rest.substr(space + 1));
    }
}

}

namespace Page {

void Stop()
{
    if (!started) {
        return;
    }

    Close();

    // CefShutdown wants every browser gone first.
    for (int i = 0; i < 100 && alive > 0; i++) {
        Sleep(10);
    }

    CefShutdown();
    started = false;
}

void Frame(IDirect3DDevice9* device)
{
    if (!started) {
        return;
    }

    for (const std::string& line : Link::Receive()) {
        Run(line);
    }

    CefRefPtr<CefBrowser> browser = Browser();
    bool hold = focused && browser;

    if (hold != held) {
        held = hold;

        if (browser) {
            browser->GetHost()->SetFocus(hold);
        }

        if (!hold) {
            Samp::Cursor(false);
        }
    }

    // Every frame: SA:MP lets go of it whenever its own chat or dialogs close.
    if (hold) {
        Samp::Cursor(true);
    }

    View::Draw(device);
}

void Resized()
{
    if (CefRefPtr<CefBrowser> browser = Browser()) {
        browser->GetHost()->WasResized();
    }
}

}
```

- **`Open`** takes `http` and `https` addresses only, so a server can't open a file from the player's disk. There is one page at a time, the way samp-cef's notes advise too: one page for all of a server's interfaces, which it shows and hides with events, is far lighter than a browser for each.
- **`Emit`** runs a line of JavaScript in the page that dispatches a `samp` event. The event's name and data are written as JSON by CEF's own `CefWriteJSON`, so whatever the gamemode sends, quotes and all, stays a string.
- **`Frame`** runs every line the server sent since the last frame, gives the page the input or takes it back, and draws.
- **`Stop`** closes the page when the game's window closes. `CefShutdown` must wait until every browser has gone. If the game ends without it, Chromium's processes notice and end too.

The page holds the input as long as it wants it, and only the page can give it back, with `samp.focus(false)`, or the server, with `focus 0`. samp-cef's notes warn about this: a page that takes the input and has no way to give it back leaves the player stuck. That is why a page that fails to load or crashes gives it back on its own.

## The player's input

The last part hands the game window's messages to the page while it holds the input, and keeps them from the game:

```cpp
namespace {

int Modifiers()
{
    int flags = 0;

    if (GetKeyState(VK_SHIFT) & 0x8000) flags |= EVENTFLAG_SHIFT_DOWN;
    if (GetKeyState(VK_CONTROL) & 0x8000) flags |= EVENTFLAG_CONTROL_DOWN;
    if (GetKeyState(VK_MENU) & 0x8000) flags |= EVENTFLAG_ALT_DOWN;
    if (GetKeyState(VK_CAPITAL) & 1) flags |= EVENTFLAG_CAPS_LOCK_ON;
    if (GetKeyState(VK_LBUTTON) & 0x8000) flags |= EVENTFLAG_LEFT_MOUSE_BUTTON;

    return flags;
}

}

namespace Page {

bool Holding()
{
    return held;
}

bool Input(UINT message, WPARAM wparam, LPARAM lparam)
{
    CefRefPtr<CefBrowser> browser = held ? Browser() : nullptr;

    if (!browser) {
        return false;
    }

    CefRefPtr<CefBrowserHost> host = browser->GetHost();
    CefMouseEvent mouse;

    mouse.x = static_cast<short>(LOWORD(lparam));
    mouse.y = static_cast<short>(HIWORD(lparam));
    mouse.modifiers = Modifiers();

    switch (message) {
    case WM_MOUSEMOVE:
        host->SendMouseMoveEvent(mouse, false);
        return true;

    case WM_LBUTTONDOWN:
    case WM_LBUTTONUP:
        host->SendMouseClickEvent(mouse, MBT_LEFT, message == WM_LBUTTONUP, 1);
        return true;

    case WM_RBUTTONDOWN:
    case WM_RBUTTONUP:
        host->SendMouseClickEvent(mouse, MBT_RIGHT, message == WM_RBUTTONUP, 1);
        return true;

    case WM_MBUTTONDOWN:
    case WM_MBUTTONUP:
        host->SendMouseClickEvent(mouse, MBT_MIDDLE, message == WM_MBUTTONUP, 1);
        return true;

    case WM_MOUSEWHEEL: {
        // The wheel's position is on the screen, not in the window.
        POINT point = { mouse.x, mouse.y };

        ScreenToClient(window, &point);
        mouse.x = point.x;
        mouse.y = point.y;
        host->SendMouseWheelEvent(mouse, 0, static_cast<short>(HIWORD(wparam)));
        return true;
    }

    case WM_KEYDOWN:
    case WM_KEYUP:
    case WM_SYSKEYDOWN:
    case WM_SYSKEYUP:
    case WM_CHAR:
    case WM_SYSCHAR: {
        // SA:MP's screenshots, and Alt+F4, stay the game's.
        if ((message == WM_KEYDOWN || message == WM_KEYUP) && wparam == VK_F8) return false;
        if (message == WM_SYSKEYDOWN && wparam == VK_F4) return false;

        CefKeyEvent key;

        key.windows_key_code = static_cast<int>(wparam);
        key.native_key_code = static_cast<int>(lparam);
        key.is_system_key = message == WM_SYSKEYDOWN || message == WM_SYSKEYUP || message == WM_SYSCHAR;
        key.modifiers = Modifiers();

        if (message == WM_KEYDOWN || message == WM_SYSKEYDOWN) {
            key.type = KEYEVENT_RAWKEYDOWN;
        } else if (message == WM_KEYUP || message == WM_SYSKEYUP) {
            key.type = KEYEVENT_KEYUP;
        } else {
            key.type = KEYEVENT_CHAR;
        }

        host->SendKeyEvent(key);
        return true;
    }
    }

    return false;
}

}
```

Mouse moves, clicks and the wheel become Chromium's mouse events, in the window's coordinates, which are the page's. Keys become its key events: `KEYEVENT_RAWKEYDOWN` and `KEYEVENT_KEYUP` for the keys themselves, and `KEYEVENT_CHAR` for the characters they type. Since `main.cpp` took over the window's messages with the `W` functions, Windows hands us characters as Unicode, whatever the code page, and turns them back for the game.

F8, SA:MP's screenshot key, and Alt+F4 stay the game's.

## The line to the server

`link.cpp` keeps the line to the server open, on a thread of its own:

```cpp
#include <winsock2.h>
#include <ws2tcpip.h>
#include <windows.h>
#include <shellapi.h>
#include <mutex>
#include "ui.h"

namespace {

const int VERSION = 1;

SOCKET link = INVALID_SOCKET;
std::mutex sending;
std::mutex receiving;
std::vector<std::string> received;

// samp.exe starts the game with the server and the player's name on its command line.
std::wstring Argument(const wchar_t* name)
{
    int count;
    LPWSTR* arguments = CommandLineToArgvW(GetCommandLineW(), &count);
    std::wstring value;

    for (int i = 0; i + 1 < count; i++) {
        if (wcscmp(arguments[i], name) == 0) {
            value = arguments[i + 1];
        }
    }

    LocalFree(arguments);

    return value;
}

// Connects, says who it is, and reads until the line drops. False if nobody listens.
bool Connect(const std::string& host, const std::string& port, const std::string& name)
{
    addrinfo hints = {};
    addrinfo* found;

    hints.ai_family = AF_INET;
    hints.ai_socktype = SOCK_STREAM;

    if (getaddrinfo(host.c_str(), port.c_str(), &hints, &found) != 0) {
        return false;
    }

    SOCKET socket = ::socket(found->ai_family, found->ai_socktype, found->ai_protocol);
    bool connected = connect(socket, found->ai_addr, static_cast<int>(found->ai_addrlen)) == 0;

    freeaddrinfo(found);

    if (!connected) {
        closesocket(socket);
        return false;
    }

    {
        std::lock_guard<std::mutex> lock(sending);
        link = socket;
    }

    Link::Send("hello " + std::to_string(VERSION) + " " + name);

    std::string input;
    char buffer[4096];
    int size;

    while ((size = recv(socket, buffer, sizeof(buffer), 0)) > 0) {
        input.append(buffer, size);

        for (size_t end; (end = input.find('\n')) != std::string::npos; input.erase(0, end + 1)) {
            std::lock_guard<std::mutex> lock(receiving);
            received.push_back(input.substr(0, end));
        }
    }

    std::lock_guard<std::mutex> lock(sending);
    closesocket(socket);
    link = INVALID_SOCKET;

    return true;
}

DWORD WINAPI Run(LPVOID)
{
    WSADATA data;

    WSAStartup(MAKEWORD(2, 2), &data);

    std::string host = Ansi(Argument(L"-h"));
    std::string port = Ansi(Argument(L"-p"));
    std::string name = Ansi(Argument(L"-n"));

    // Back after every drop, as long as someone listens: a server without the plugin
    // doesn't, and the player plays on without pages.
    while (Connect(host, port, name)) {
        Sleep(5000);
    }

    return 0;
}

}

namespace Link {

void Start()
{
    CloseHandle(CreateThread(nullptr, 0, Run, nullptr, 0, nullptr));
}

void Send(const std::string& line)
{
    std::lock_guard<std::mutex> lock(sending);

    if (link != INVALID_SOCKET) {
        std::string data = line + "\n";
        send(link, data.data(), static_cast<int>(data.size()), 0);
    }
}

// What the server sent since the last frame, for the game's thread.
std::vector<std::string> Receive()
{
    std::lock_guard<std::mutex> lock(receiving);
    std::vector<std::string> lines;

    lines.swap(received);

    return lines;
}

}
```

samp.exe starts the game with the server's address, its port and the player's name on gta_sa.exe's command line, as `-h`, `-p` and `-n`, which is where samp.dll reads them from too. BigETI's [sampcmd](https://github.com/BigETI/sampcmd), which starts the game without samp.exe, relies on the same thing. The plugin reads them there, without asking samp.dll anything.

It connects over TCP, to the same port number the server uses. SA:MP only uses that port over UDP, so the same number over TCP is free, and a host has one port to open for both. If nobody listens, the server doesn't have the plugin, and the player plays on without pages. If the line drops, it tries again five seconds later.

This is the first place I chose differently from samp-cef, which opens a second connection over UDP, on another port, 7779.

## The server's plugin

On the server, the plugin listens for the players' plugins, matches each one with its player, and turns lines into callbacks. Everything happens in `ProcessTick`, which the server calls on its own thread, between its other work. The sockets never block: each tick, the plugin asks which ones have something, takes it, and moves on. There is no thread of its own, and so no lock, and Pawn is only ever called from the server's thread, which is the only safe place to call it from.

It comes in three parts. The first is its state:

```cpp
#ifdef _WIN32
#define _WIN32_WINNT 0x0600
#include <winsock2.h>
#include <ws2tcpip.h>
using Socket = SOCKET;
#define poll WSAPoll
#define MSG_NOSIGNAL 0
#define CloseSocket closesocket
#else
#include <arpa/inet.h>
#include <cerrno>
#include <fcntl.h>
#include <netinet/in.h>
#include <poll.h>
#include <sys/socket.h>
#include <unistd.h>
using Socket = int;
#define INVALID_SOCKET (-1)
#define CloseSocket close
#endif

#include <cstdlib>
#include <ctime>
#include <list>
#include <set>
#include <string>
#include <vector>
#include "amx/amx.h"
#include "plugincommon.h"

extern void* pAMXFunctions;

namespace {

const int VERSION = 1;
const int MAX_PLAYERS = 1000;
// The longest line a client may send, well within a script's heap, and how long it
// has to say who it is.
const size_t MAX_LINE = 2048;
const int PATIENCE = 60;

using logprintf_t = void (*)(const char* format, ...);
logprintf_t logprintf;

struct Peer {
    Socket socket;
    std::string ip;
    std::string name;
    std::string input;
    std::time_t since = std::time(nullptr);
    int player = -1;
    bool dead = false;
};

struct Player {
    bool connected = false;
    std::string name;
    std::string ip;
    Peer* peer = nullptr;
};

Socket listener = INVALID_SOCKET;
std::list<Peer> peers;
Player players[MAX_PLAYERS];
std::set<AMX*> scripts;

bool Unblock(Socket socket)
{
#ifdef _WIN32
    u_long on = 1;
    return ioctlsocket(socket, FIONBIO, &on) == 0;
#else
    return fcntl(socket, F_SETFL, fcntl(socket, F_GETFL) | O_NONBLOCK) == 0;
#endif
}

std::string String(AMX* amx, cell address)
{
    cell* physical;
    int length;

    amx_GetAddr(amx, address, &physical);
    amx_StrLen(physical, &length);

    std::vector<char> text(length + 1);

    amx_GetString(text.data(), physical, 0, text.size());

    return text.data();
}

// One line of the protocol: no line breaks inside.
std::string Line(std::string text)
{
    for (char& c : text) {
        if (c == '\n' || c == '\r') {
            c = ' ';
        }
    }

    return text;
}

// A string on a script's heap, for a public to take.
bool Allot(AMX* amx, const std::string& text, cell& address)
{
    cell* physical;

    if (amx_Allot(amx, static_cast<int>(text.size()) + 1, &address, &physical) != AMX_ERR_NONE) {
        return false;
    }

    amx_SetString(physical, text.c_str(), 0, 0, text.size() + 1);

    return true;
}

// Calls a public in each script that has one: the gamemode and the filterscripts. Its
// strings go on the script's heap first, and only once they all fit are its arguments
// pushed, last to first. The heap is put back as it was after.
template <typename Push>
void Call(const char* name, Push push)
{
    for (AMX* amx : std::set<AMX*>(scripts)) {
        int index;
        cell result;
        cell heap = amx->hea;

        if (amx_FindPublic(amx, name, &index) == AMX_ERR_NONE && push(amx)) {
            amx_Exec(amx, &result, index);
        }

        amx_Release(amx, heap);
    }
}

void Send(int playerid, const std::string& line)
{
    if (playerid < 0 || playerid >= MAX_PLAYERS || !players[playerid].peer) {
        return;
    }

    Peer& peer = *players[playerid].peer;
    std::string data = line + "\n";

    // A client that stopped reading lets its buffer fill up: let it go.
    if (send(peer.socket, data.data(), static_cast<int>(data.size()), MSG_NOSIGNAL) != static_cast<int>(data.size())) {
        peer.dead = true;
    }
}

}
```

- **`Call`** calls a public in every script that has it, the gamemode and the filterscripts. A script's heap is small, so a public's strings go on it first, and the call only happens once they all fit. Then its arguments are pushed, last to first, and after the call the heap is put back as it was.
- **`Send`** gives up on a client whose buffer is full: a client that stops reading is gone, or close to it.
- **`MSG_NOSIGNAL`.** On Linux, sending to a connection that just closed raises a signal that ends the whole server, and this asks for an error instead.

The second part is where the clients' lines are read and handled:

```cpp
namespace {

// A client and a player, when the client's name and address are the player's.
void Match(Peer& peer)
{
    if (peer.name.empty() || peer.player != -1) {
        return;
    }

    for (int playerid = 0; playerid < MAX_PLAYERS; playerid++) {
        Player& player = players[playerid];

        if (player.connected && !player.peer && player.ip == peer.ip && player.name == peer.name) {
            player.peer = &peer;
            peer.player = playerid;

            Call("OnPlayerUILink", [playerid](AMX* amx) {
                amx_Push(amx, playerid);
                return true;
            });

            return;
        }
    }
}

void Handle(Peer& peer, const std::string& line)
{
    size_t space = line.find(' ');
    std::string command = line.substr(0, space);
    std::string rest = space == std::string::npos ? "" : line.substr(space + 1);

    // First, who it is: "hello <version> <name>".
    if (peer.name.empty()) {
        space = rest.find(' ');

        if (command != "hello" || std::atoi(rest.c_str()) != VERSION || space == std::string::npos) {
            peer.dead = true;
            return;
        }

        peer.name = rest.substr(space + 1);
        Match(peer);
        return;
    }

    int playerid = peer.player;

    if (playerid == -1) {
        return;
    }

    if (command == "loaded") {
        int status = std::atoi(rest.c_str());

        Call("OnPlayerUILoad", [playerid, status](AMX* amx) {
            amx_Push(amx, status);
            amx_Push(amx, playerid);
            return true;
        });
    } else if (command == "emit") {
        space = rest.find(' ');

        std::string event = rest.substr(0, space);
        std::string data = space == std::string::npos ? "" : rest.substr(space + 1);

        if (event.empty()) {
            return;
        }

        Call("OnPlayerUIEvent", [playerid, &event, &data](AMX* amx) {
            cell eventAddress;
            cell dataAddress;

            if (!Allot(amx, event, eventAddress) || !Allot(amx, data, dataAddress)) {
                return false;
            }

            amx_Push(amx, dataAddress);
            amx_Push(amx, eventAddress);
            amx_Push(amx, playerid);

            return true;
        });
    }
}

void Poll()
{
    std::vector<pollfd> watched(1);

    watched[0].fd = listener;
    watched[0].events = POLLIN;

    for (Peer& peer : peers) {
        watched.push_back({ peer.socket, POLLIN, 0 });
    }

    // Nothing waits: whatever came since the last tick, and on.
    if (poll(watched.data(), static_cast<unsigned long>(watched.size()), 0) > 0) {
        size_t i = 1;

        for (Peer& peer : peers) {
            if (watched[i++].revents == 0) {
                continue;
            }

            char buffer[4096];
            int size = recv(peer.socket, buffer, sizeof(buffer), 0);

            if (size <= 0) {
                peer.dead = true;
                continue;
            }

            peer.input.append(buffer, size);

            for (size_t end; !peer.dead && (end = peer.input.find('\n')) != std::string::npos; ) {
                std::string line = peer.input.substr(0, end);

                peer.input.erase(0, end + 1);

                if (!line.empty() && line.back() == '\r') {
                    line.pop_back();
                }

                if (line.size() > MAX_LINE) {
                    peer.dead = true;
                    break;
                }

                Handle(peer, line);
            }

            if (peer.input.size() > MAX_LINE) {
                peer.dead = true;
            }
        }

        // New clients, after the ones above: they aren't in the list that was watched.
        if (watched[0].revents & POLLIN) {
            sockaddr_in from = {};
            socklen_t length = sizeof(from);
            Socket socket = accept(listener, reinterpret_cast<sockaddr*>(&from), &length);

            if (socket != INVALID_SOCKET && Unblock(socket)) {
                char ip[INET_ADDRSTRLEN];

                inet_ntop(AF_INET, &from.sin_addr, ip, sizeof(ip));
                peers.push_back({ socket, ip });
            } else if (socket != INVALID_SOCKET) {
                CloseSocket(socket);
            }
        }
    }

    // The ones gone, or that never said who they were.
    std::time_t now = std::time(nullptr);

    peers.remove_if([now](Peer& peer) {
        if (!peer.dead && (peer.player != -1 || now - peer.since < PATIENCE)) {
            return false;
        }

        if (peer.player != -1 && players[peer.player].peer == &peer) {
            players[peer.player].peer = nullptr;
        }

        CloseSocket(peer.socket);

        return true;
    });
}

}
```

A client says `hello` first, with the plugin's version and the player's name, and `Match` looks for a player with that name, from that address, who doesn't have a client yet. The two can come in either order: the plugin connects as soon as the game starts, usually before the player has joined, so `UI_PlayerConnect` looks for a match too. A client that hasn't been matched within a minute is let go, and tries again, and so is one that sends a line longer than 2048 bytes, which the plugin never does.

This is the second place I chose differently. samp-cef matches by address alone, so two players behind the same router, on the same address, can't both use it. The name and the address together tell them apart. They don't prove anything, though: someone on the same network who knows a player's name could still claim to be them, by connecting before their plugin does. For pages, that is a fair trade. For anything more, see "Other ways to do it" below.

The last part is the natives, and what the server needs from any plugin:

```cpp
namespace {

// UI_Listen(port): on the server's own port number, over TCP, where SA:MP only uses UDP.
cell AMX_NATIVE_CALL UI_Listen(AMX*, cell* params)
{
    if (listener != INVALID_SOCKET) {
        return 1;
    }

    Socket socket = ::socket(AF_INET, SOCK_STREAM, IPPROTO_TCP);
    sockaddr_in address = {};
    int on = 1;

    address.sin_family = AF_INET;
    address.sin_addr.s_addr = htonl(INADDR_ANY);
    address.sin_port = htons(static_cast<unsigned short>(params[1]));
    setsockopt(socket, SOL_SOCKET, SO_REUSEADDR, reinterpret_cast<const char*>(&on), sizeof(on));

    if (bind(socket, reinterpret_cast<sockaddr*>(&address), sizeof(address)) != 0
        || listen(socket, SOMAXCONN) != 0 || !Unblock(socket)) {
        logprintf("[ui] Couldn't listen on TCP port %d.", static_cast<int>(params[1]));
        CloseSocket(socket);
        return 0;
    }

    listener = socket;
    logprintf("[ui] Listening on TCP port %d.", static_cast<int>(params[1]));

    return 1;
}

// UI_PlayerConnect(playerid, const name[], const ip[]), from the include.
cell AMX_NATIVE_CALL UI_PlayerConnect(AMX* amx, cell* params)
{
    int playerid = params[1];

    if (playerid < 0 || playerid >= MAX_PLAYERS) {
        return 0;
    }

    // After a gamemode restart, the same player again, whose client is still here.
    if (Peer* peer = players[playerid].peer) {
        peer->player = -1;
    }

    players[playerid] = { true, String(amx, params[2]), String(amx, params[3]), nullptr };

    // Its client may well have said hello first.
    for (Peer& peer : peers) {
        Match(peer);
    }

    return 1;
}

// UI_PlayerDisconnect(playerid), from the include.
cell AMX_NATIVE_CALL UI_PlayerDisconnect(AMX*, cell* params)
{
    int playerid = params[1];

    if (playerid < 0 || playerid >= MAX_PLAYERS) {
        return 0;
    }

    if (Peer* peer = players[playerid].peer) {
        peer->dead = true;
        peer->player = -1;
    }

    players[playerid] = {};

    return 1;
}

// UI_Linked(playerid)
cell AMX_NATIVE_CALL UI_Linked(AMX*, cell* params)
{
    return params[1] >= 0 && params[1] < MAX_PLAYERS && players[params[1]].peer != nullptr;
}

// UI_Open(playerid, const url[])
cell AMX_NATIVE_CALL UI_Open(AMX* amx, cell* params)
{
    Send(params[1], "open " + Line(String(amx, params[2])));
    return 1;
}

// UI_Close(playerid)
cell AMX_NATIVE_CALL UI_Close(AMX*, cell* params)
{
    Send(params[1], "close");
    return 1;
}

// UI_Focus(playerid, bool:focus)
cell AMX_NATIVE_CALL UI_Focus(AMX*, cell* params)
{
    Send(params[1], params[2] ? "focus 1" : "focus 0");
    return 1;
}

// UI_Emit(playerid, const event[], const data[] = "")
cell AMX_NATIVE_CALL UI_Emit(AMX* amx, cell* params)
{
    std::string event = String(amx, params[2]);

    if (event.empty() || event.find_first_of(" \r\n") != std::string::npos) {
        return 0;
    }

    Send(params[1], "emit " + event + " " + Line(String(amx, params[3])));

    return 1;
}

const AMX_NATIVE_INFO natives[] = {
    { "UI_Listen", UI_Listen },
    { "UI_PlayerConnect", UI_PlayerConnect },
    { "UI_PlayerDisconnect", UI_PlayerDisconnect },
    { "UI_Linked", UI_Linked },
    { "UI_Open", UI_Open },
    { "UI_Close", UI_Close },
    { "UI_Focus", UI_Focus },
    { "UI_Emit", UI_Emit },
    { nullptr, nullptr },
};

}

PLUGIN_EXPORT unsigned int PLUGIN_CALL Supports()
{
    return SUPPORTS_VERSION | SUPPORTS_AMX_NATIVES | SUPPORTS_PROCESS_TICK;
}

PLUGIN_EXPORT bool PLUGIN_CALL Load(void** data)
{
    pAMXFunctions = data[PLUGIN_DATA_AMX_EXPORTS];
    logprintf = reinterpret_cast<logprintf_t>(data[PLUGIN_DATA_LOGPRINTF]);

#ifdef _WIN32
    WSADATA wsa;
    WSAStartup(MAKEWORD(2, 2), &wsa);
#endif

    return true;
}

PLUGIN_EXPORT void PLUGIN_CALL Unload()
{
    for (Peer& peer : peers) {
        CloseSocket(peer.socket);
    }

    if (listener != INVALID_SOCKET) {
        CloseSocket(listener);
    }
}

PLUGIN_EXPORT int PLUGIN_CALL AmxLoad(AMX* amx)
{
    scripts.insert(amx);
    return amx_Register(amx, natives, -1);
}

PLUGIN_EXPORT int PLUGIN_CALL AmxUnload(AMX* amx)
{
    scripts.erase(amx);
    return AMX_ERR_NONE;
}

// Every server tick, on the server's own thread: the only place Pawn is called from.
PLUGIN_EXPORT void PLUGIN_CALL ProcessTick()
{
    if (listener != INVALID_SOCKET) {
        Poll();
    }
}
```

## The include

`ui.inc` declares the natives and callbacks, and hooks the three callbacks the plugin needs to know about, so the gamemode doesn't have to:

```pawn
#if defined _ui_included
    #endinput
#endif
#define _ui_included

native UI_Listen(port);
native UI_PlayerConnect(playerid, const name[], const ip[]);
native UI_PlayerDisconnect(playerid);
native UI_Linked(playerid);
native UI_Open(playerid, const url[]);
native UI_Close(playerid);
native UI_Focus(playerid, bool:focus);
native UI_Emit(playerid, const event[], const data[] = "");

forward OnPlayerUILink(playerid);
forward OnPlayerUILoad(playerid, status);
forward OnPlayerUIEvent(playerid, const event[], const data[]);

public OnGameModeInit()
{
    UI_Listen(GetServerVarAsInt("port"));

    #if defined UI_OnGameModeInit
        return UI_OnGameModeInit();
    #else
        return 1;
    #endif
}

#if defined _ALS_OnGameModeInit
    #undef OnGameModeInit
#else
    #define _ALS_OnGameModeInit
#endif
#define OnGameModeInit UI_OnGameModeInit
#if defined UI_OnGameModeInit
    forward UI_OnGameModeInit();
#endif

public OnPlayerConnect(playerid)
{
    new name[MAX_PLAYER_NAME], ip[16];

    GetPlayerName(playerid, name, sizeof(name));
    GetPlayerIp(playerid, ip, sizeof(ip));
    UI_PlayerConnect(playerid, name, ip);

    #if defined UI_OnPlayerConnect
        return UI_OnPlayerConnect(playerid);
    #else
        return 1;
    #endif
}

#if defined _ALS_OnPlayerConnect
    #undef OnPlayerConnect
#else
    #define _ALS_OnPlayerConnect
#endif
#define OnPlayerConnect UI_OnPlayerConnect
#if defined UI_OnPlayerConnect
    forward UI_OnPlayerConnect(playerid);
#endif

// The gamemode's own first, while it can still send the player's page a last word.
public OnPlayerDisconnect(playerid, reason)
{
    #if defined UI_OnPlayerDisconnect
        UI_OnPlayerDisconnect(playerid, reason);
    #endif

    UI_PlayerDisconnect(playerid);

    return 1;
}

#if defined _ALS_OnPlayerDisconnect
    #undef OnPlayerDisconnect
#else
    #define _ALS_OnPlayerDisconnect
#endif
#define OnPlayerDisconnect UI_OnPlayerDisconnect
#if defined UI_OnPlayerDisconnect
    forward UI_OnPlayerDisconnect(playerid, reason);
#endif
```

- **`OnGameModeInit`** starts listening on the server's own port, over TCP.
- **`OnPlayerConnect`** tells the plugin each player's name and address.
- **`OnPlayerDisconnect`** tells it the player left, after the gamemode's own callback, which can still send the page a last event.

It uses the usual hooking pattern: the include's callback calls the gamemode's, renamed with a `#define`.

| Native or callback | Does |
|---|---|
| `UI_Open(playerid, const url[])` | Opens a page for the player, in place of any other |
| `UI_Close(playerid)` | Closes it |
| `UI_Focus(playerid, bool:focus)` | Gives the page the player's input, or takes it back |
| `UI_Emit(playerid, const event[], const data[] = "")` | Sends the page an event, with its data |
| `UI_Linked(playerid)` | Whether the player's plugin is connected |
| `OnPlayerUILink(playerid)` | The player's plugin connected |
| `OnPlayerUILoad(playerid, status)` | The page loaded, with its HTTP status, or 0 if it didn't |
| `OnPlayerUIEvent(playerid, const event[], const data[])` | The page sent an event |

## A login screen

Here it all is, for a login screen. The gamemode:

```pawn
#include <a_samp>
#include <ui>

#define LOGIN_PAGE "https://ui.example.com/login.html"
#define DIALOG_LOGIN 1

forward UI_Fallback(playerid);

main() {}

public OnPlayerConnect(playerid)
{
    // Not everyone has the plugin: a dialog for whoever has no page in ten seconds.
    SetTimerEx("UI_Fallback", 10000, false, "i", playerid);
    return 1;
}

public OnPlayerUILink(playerid)
{
    UI_Open(playerid, LOGIN_PAGE);
    return 1;
}

public OnPlayerUILoad(playerid, status)
{
    if (status != 200) {
        return 1;
    }

    new name[MAX_PLAYER_NAME];

    GetPlayerName(playerid, name, sizeof(name));
    UI_Emit(playerid, "login:show", name);
    UI_Focus(playerid, true);
    SetPVarInt(playerid, "UI", 1);
    return 1;
}

public OnPlayerUIEvent(playerid, const event[], const data[])
{
    if (!strcmp(event, "login:submit")) {
        if (IsRightPassword(playerid, data)) {
            UI_Emit(playerid, "login:done");
            UI_Focus(playerid, false);
            OnPlayerLogIn(playerid);
        } else {
            UI_Emit(playerid, "login:wrong");
        }
    }

    return 1;
}

public UI_Fallback(playerid)
{
    if (IsPlayerConnected(playerid) && !GetPVarInt(playerid, "UI")) {
        ShowPlayerDialog(playerid, DIALOG_LOGIN, DIALOG_STYLE_PASSWORD, "Log in", "Your password:", "Log in", "Quit");
    }

    return 1;
}

public OnDialogResponse(playerid, dialogid, response, listitem, inputtext[])
{
    if (dialogid == DIALOG_LOGIN) {
        if (!response) {
            Kick(playerid);
        } else if (IsRightPassword(playerid, inputtext)) {
            OnPlayerLogIn(playerid);
        } else {
            ShowPlayerDialog(playerid, DIALOG_LOGIN, DIALOG_STYLE_PASSWORD, "Log in", "That's not it. Your password:", "Log in", "Quit");
        }

        return 1;
    }

    return 0;
}
```

`IsRightPassword` and `OnPlayerLogIn` are your own, whatever your accounts are saved in. The page takes the place of the login dialog for whoever has the plugin. For anyone else, the timer shows the dialog after ten seconds.

The `!strcmp` works here because the plugin never passes an empty event name. `strcmp` says an empty string equals anything, so it's worth checking for one in any callback that can get one.

The page, served from your website:

```html
<!doctype html>
<html lang="en">
<meta charset="utf-8">
<title>Log in</title>
<style>
  html, body {
    height: 100%;
    margin: 0;
    background: transparent;
    font: 16px/1.5 "Segoe UI", sans-serif;
  }

  body {
    display: grid;
    place-items: center;
  }

  form {
    width: 320px;
    padding: 24px;
    border-radius: 12px;
    background: rgb(16 16 22 / 0.92);
    color: #eee;
  }

  form[hidden], p[hidden] {
    display: none;
  }

  input, button {
    box-sizing: border-box;
    width: 100%;
    margin-top: 12px;
    padding: 10px 12px;
    border: 0;
    border-radius: 8px;
    font: inherit;
  }

  button {
    background: #7b6cf6;
    color: #fff;
    cursor: pointer;
  }

  #wrong {
    color: #ff8a8a;
  }
</style>

<form id="login" hidden>
  <h1>Welcome back, <span id="name"></span></h1>
  <input id="password" type="password" placeholder="Password" autocomplete="current-password" required>
  <button>Log in</button>
  <p id="wrong" hidden>That's not it. Try again.</p>
</form>

<script>
  const form = document.getElementById("login");
  const password = document.getElementById("password");
  const wrong = document.getElementById("wrong");

  // The gamemode's events, by name.
  const on = {
    "login:show": (name) => {
      document.getElementById("name").textContent = name;
      form.hidden = false;
      password.focus();
    },
    "login:wrong": () => {
      wrong.hidden = false;
      password.focus();
    },
    "login:done": () => {
      form.hidden = true;
    },
  };

  addEventListener("samp", ({ detail }) => on[detail.event]?.(detail.data));

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    samp.emit("login:submit", password.value);
    password.value = "";
  });
</script>
```

- **The background is transparent,** so the game shows around the form.
- **The player's name goes in with `textContent`,** never `innerHTML`, so a name can't add markup to the page.
- **One handler for each event,** by name, takes the place of a TextDraw for each state.

Any other page works the same way: an inventory, a phone, a map. For one that the player opens and closes themselves, give the input back on Escape:

```js
addEventListener("keydown", (event) => {
  if (event.key === "Escape") {
    samp.focus(false);
    samp.emit("phone:closed");
  }
});
```

Two things help while building pages:

- **A stand-in for `samp`,** so the page works in a normal browser too, and its events can be sent from the console:

  ```js
  window.samp ??= { emit: (...sent) => console.warn("samp.emit", ...sent), focus: () => {} };
  // dispatchEvent(new CustomEvent("samp", { detail: { event: "login:show", data: "Oussama" } }))
  ```

- **Chromium's developer tools.** Set `settings.remote_debugging_port = 9222` in `Page::Start` while you work, and open `http://localhost:9222` in Chrome, to inspect the page inside the game.

## Building it

**The helper** is a 32-bit Windows executable, `ui_helper.exe`, linked with `libcef.lib` and `libcef_dll_wrapper.lib`. The wrapper is built from the CEF distribution with CMake, for Win32, and uses the static runtime, `/MT`, by default, so the helper and the plugin should too.

**The plugin** is a 32-bit DLL named `ui.asi`, linked with:

- `libcef.lib` and `libcef_dll_wrapper.lib`, with `/DELAYLOAD:libcef.dll` and `delayimp.lib`
- `d3d9.lib` and `d3dx9.lib`, from the DirectX SDK
- MinHook's `libMinHook.x86.lib`
- `ws2_32.lib`, `shell32.lib` and `version.lib`

On the player's side, it all goes in the game's folder:

```text
GTA San Andreas/
├── gta_sa.exe
├── samp.dll
├── ui.asi
└── ui/
    ├── ui_helper.exe
    ├── libcef.dll, chrome_elf.dll, and the other DLLs from CEF's Release folder
    ├── snapshot_blob.bin, v8_context_snapshot.bin
    ├── icudtl.dat, and the .pak files from CEF's Resources folder
    └── locales/
```

`libcef.dll` alone is 112 MB, and all of it is about 160 MB. Most of `locales/` can go: Chromium only needs the languages your pages are in, and en-US.pak.

**The server's plugin** is `ui.dll` on Windows and `ui.so` on Linux, built 32-bit with the SDK's `amxplugin.cpp`. On Windows it links `ws2_32.lib` and exports its functions through a `.def` file, like any SA:MP plugin. On Linux it is built with `-m32 -shared -fPIC`. Add it to `server.cfg`:

```text
plugins ui.so
```

Then open the server's port over TCP, as well as UDP.

## Keeping it safe

A page in the game is a page from the internet, with a line to your gamemode. Most of what keeps it safe is above, but it's worth having in one place:

- **What the page sends is player input,** like a dialog's `inputtext`. A player can send anything through `samp.emit`, or write their own client that does. Check it in Pawn as you would anything a player types.
- **Pages only come from the server's address, over `http` or `https`.** Nothing from the disk, no popups, and no navigating away from the address the server opened.
- **The bridge is the page's only.** Frames inside the page, ads or embeds, don't get `samp`, and the plugin ignores messages from them.
- **Serve your pages over `https`.** Over plain `http`, anyone on the player's network could change the page, and the page talks to your gamemode.
- **The line to the server isn't encrypted,** any more than SA:MP's own traffic is. A password typed into a page travels as one typed into a dialog does.
- **A page that takes the input must give it back.** Make sure there is always a way out, for the player and for the gamemode.

## Other ways to do it

This is one way among a few. These are the others I looked at, and what each would change.

### samp-cef

[samp-cef](https://github.com/ZOTTCE/samp-cef) is the project I learned the most from, and it goes further than this tutorial in a few places:

- **It draws through the game's own sprites,** RenderWare's, rather than Direct3D directly.
- **It can put a page on an object,** in place of one of its textures: a TV playing a video, a billboard, a screen in an interior.
- **It plays the page's sound through OpenAL,** in 3D for pages on objects, so the sound comes from the object and fades with distance.
- **Other plugins can use it,** through a C API, to make their own browsers.
- **It allows several browsers per player,** each with its own ID.

Where it differs on the network side, a UDP connection on its own port, players matched by address alone, I explained above.

### Inside SA:MP's own connection

Instead of a second connection, the messages could ride on SA:MP's own: a client and a server already connected, with the player's identity settled by SA:MP itself. On the server, [Pawn.RakNet](https://github.com/urShadow/Pawn.RakNet) lets Pawn send packets to a player with `PR_SendPacket` and read the ones a player sends in `OnIncomingPacket`, including packets SA:MP itself knows nothing about. On the client, the plugin would send and read those through samp.dll's RakNet client.

[sampvoice](https://github.com/CyberMor/sampvoice) has done this since 2019, with its own packet ID inside SA:MP's connection. It's the better design: no second port, and nobody can claim to be another player. The cost is more of samp.dll's insides, the RakNet client's place and functions, for each version, on top of the cursor's. If your server only supports one client version anyway, it's the way I would go.

### A page that talks to your website

The page is a web page, and it can talk to your website directly, with `fetch` or a WebSocket. The gamemode then only needs to open the page, with a one-time token in its address that your website checks, and the rest goes between the page and the website, which shares your database with the gamemode. That suits pages that are mostly about data, like a forum, a shop or a leaderboard, more than ones that react to the game.

### How other games do it

Multi Theft Auto has had Chromium built in since 2015, and its take is the most thought through I found. Its pages come in two kinds:

- **Local pages** come from the server's own files, which the game downloads with the rest of them, at `http://mta/local/`. Only they can call `mta.triggerEvent`, its `samp.emit`, and only they can be scripted from Lua.
- **Remote pages** come from the internet, from domains on a whitelist or ones the player agrees to when asked. They can't trigger anything in the game, and Lua can't run anything in them.

That split is what I would add to this plugin next: the pages that can talk to the gamemode should come from the server itself, not from wherever an address points. On the drawing side, MTA also keeps its texture in the managed pool, and holds Chromium's thread in `OnPaint` until the game has copied the frame, as samp-cef does.

The multiplayer mods for GTA V settle on the same shape of message as samp-cef and this plugin, named events with their data, and differ in how they carry them:

- **FiveM** sends the page a message with `SendNUIMessage`, which arrives as a `message` event. The page answers with `fetch` to `https://<resource>/<callback>`, which never leaves the game: FiveM catches the request and turns it into an event, and whatever the script answers becomes the response.
- **RAGE:MP** runs JavaScript in the page with `browser.execute`, and the page calls `mp.trigger` to fire an event in the game's scripts.
- **alt:V** has the same `emit` and `on` on both sides, in the game's scripts and in the page.

FiveM's way would suit this plugin too. A request caught with CEF's scheme handlers needs no code in the page's process at all, and it gives the page an answer to wait for, which `samp.emit` can't.

### Interfaces the player installs

The BlastHack community has a long line of client-side tools: MoonLoader, which runs Lua scripts in the game, with Dear ImGui through its imgui and mimgui libraries, and SAMPFUNCS. They draw interfaces in the game as well, but the player chooses and installs those scripts. The server doesn't drive them, so they're the opposite of what I wanted.

### Something lighter than Chromium

Chromium is heavy for a game's interface, and Ultralight is a renderer made for exactly that: built on WebKit, small and fast, and free for small studios. Since 1.1, in January, it only comes in 64-bit, though, and GTA San Andreas is 32-bit, which leaves it out for SA:MP.

## Where this leaves TextDraws

TextDraws aren't going anywhere. Everyone has them, they don't need anything installed, and a speedometer or a clock is still easier as a TextDraw than as anything else. Where they hurt is anything with a layout, a list, or a field to type into, and that is where a page earns its 160 MB.

It also brings together two things I've spent years on: the game my first tutorials were for, and the web I work on every day. If you build something with it, I'd love to see it.
