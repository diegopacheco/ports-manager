CXX = xcrun clang++
CXXFLAGS ?= -std=c++20 -Wall -Wextra -Werror -O2
LIB = src/tsv.cpp src/client.cpp

all: build/check

build/check: $(LIB) src/check.cpp src/*.hpp
	mkdir -p build
	$(CXX) $(CXXFLAGS) $(LIB) src/check.cpp -o $@

build/tsv_test: $(LIB) test/tsv_test.cpp src/*.hpp
	mkdir -p build
	$(CXX) $(CXXFLAGS) $(LIB) test/tsv_test.cpp -o $@

test: build/tsv_test
	./build/tsv_test

clean:
	rm -rf build

.PHONY: all test clean
